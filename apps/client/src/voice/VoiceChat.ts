import type { Room } from '@colyseus/sdk'
import {
  VOICE_MSG,
  type FarmerView,
  type VoiceMuteRequest,
  type VoiceMutesMessage,
  type VoicePairedMessage,
  type VoicePartedMessage,
  type VoiceSetRequest,
  type VoiceSignal,
} from '@ff2/shared'
import type Phaser from 'phaser'
import type { MediaChannel } from '../audio/mediaUnlock'
import { voiceGain } from '../audio/soundSettings'
import { VOICE_ICE_SERVERS, VOICE_SIGNAL_EVERY_MS } from '../constants/voice'
import { onRoomMessage } from '../net/onRoomMessage'
import { sendIfOpen } from '../net/sendIfOpen'
import { SoundPrefs } from '../state/SoundPrefs'
import { lowerGameWhileCapturing } from './gameUnderMic'
import { Microphone, type MicOutcome } from './Microphone'
import { SignalQueue } from './SignalQueue'
import { VoicePeer } from './VoicePeer'
import { VoiceSpeaker } from './VoiceSpeaker'

const REGISTRY_KEY = 'voiceChat'

/** What a room must offer to carry voice. */
export type VoiceRoom = Pick<Room, 'onMessage' | 'send' | 'sessionId' | 'state' | 'onDrop' | 'onReconnect'>

/** One nearby player this player is connected to. */
interface Companion {
  sessionId: string
  peer: VoicePeer
  speaker?: VoiceSpeaker
  failed: boolean
}

export interface VoiceChatParts {
  mic: (onChange: (track: MediaStreamTrack | null) => void) => Microphone
  connection: () => RTCPeerConnection
  speaker: (track: MediaStreamTrack) => VoiceSpeaker
  /** Whether the player left voice on, kept on this device. */
  kept: { on: boolean }
}

/**
 * Proximity voice for the whole game (#661): on from the start, so a player hears who is near without a microphone
 * (#696), until turned off in the menu, which this device remembers. It connects to whoever the server pairs in the
 * room on screen. The microphone starts muted and closes on every map change, dropped connection or when the game goes
 * to the background; it never opens by itself and is never saved.
 */
export class VoiceChat {
  private on: boolean
  private room: VoiceRoom | undefined
  private stopRoom: (() => void)[] = []
  private readonly companions = new Map<string, Companion>()
  private readonly queue = new SignalQueue()
  private mutes: ReadonlySet<string> = new Set()
  private readonly mic: Microphone
  private track: MediaStreamTrack | null = null
  private readonly listeners = new Set<() => void>()
  private sender: ReturnType<typeof setInterval> | undefined
  /** No direct connection with this seat's player (the scene tells the player). */
  onFailed: ((sessionId: string) => void) | undefined

  constructor(private readonly parts: VoiceChatParts) {
    this.on = parts.kept.on
    this.mic = parts.mic((track) => {
      this.track = track
      for (const { peer } of this.companions.values()) peer.say(track)
      this.changed()
    })
  }

  /** Makes the game's one voice chat (it needs the browser's audio: none without Web Audio). */
  static install(game: Phaser.Game, sound: Phaser.Sound.WebAudioSoundManager, channel: MediaChannel): void {
    const { context } = sound
    const prefs = SoundPrefs.of(game)
    const out = context.createGain()
    out.connect(context.destination)
    const follow = () => (out.gain.value = voiceGain(prefs.settings))
    follow()
    prefs.watch(follow)
    const capture = lowerGameWhileCapturing(channel, sound.masterVolumeNode.gain, () => context.currentTime)
    const voice = new VoiceChat({
      mic: (onChange) => new Microphone(capture, onChange),
      connection: () => new RTCPeerConnection({ iceServers: VOICE_ICE_SERVERS }),
      speaker: (track) => new VoiceSpeaker(context, track, out),
      kept: {
        get on() {
          return prefs.settings.voiceOn
        },
        set on(voiceOn) {
          prefs.set({ ...prefs.settings, voiceOn })
        },
      },
    })
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') voice.closeMic()
    })
    game.registry.set(REGISTRY_KEY, voice)
  }

  static of(game: Phaser.Game): VoiceChat | undefined {
    return game.registry.get(REGISTRY_KEY) as VoiceChat | undefined
  }

  /** Voice is on: this player hears who is near, and may open the microphone. */
  get isOn(): boolean {
    return this.on
  }

  get isMicOpen(): boolean {
    return this.mic.isOpen
  }

  /** The room on screen, while voice is in one. */
  get currentRoom(): VoiceRoom | undefined {
    return this.room
  }

  /** Calls `listener` when voice, the microphone or a mute changes; returns the way to stop. */
  watch(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  setOn(on: boolean): void {
    if (on === this.on) return
    this.on = on
    this.parts.kept.on = on
    if (!on) {
      this.mic.close()
      this.partAll()
    }
    this.tellRoom()
    this.changed()
  }

  /** The player's tap on the microphone: also turns voice back on, once the browser lets it record. */
  async openMic(): Promise<MicOutcome> {
    const outcome = await this.mic.open()
    if (outcome !== 'open') return outcome
    if (!this.on) this.setOn(true)
    else if ([...this.companions.values()].some(({ failed }) => failed)) this.meetAgain()
    return outcome
  }

  closeMic(): void {
    this.mic.close()
  }

  /** Voice in this map's room, until the returned call (the scene ending). */
  enter(room: VoiceRoom): () => void {
    this.leave()
    this.room = room
    const dropped = () => {
      this.mic.close()
      this.partAll()
    }
    const back = () => this.tellRoom()
    room.onDrop(dropped)
    room.onReconnect(back)
    this.stopRoom = [
      onRoomMessage<VoicePairedMessage>(room, VOICE_MSG.paired, (message) => this.meet(message)),
      onRoomMessage<VoicePartedMessage>(room, VOICE_MSG.parted, ({ pair }) => this.part(pair)),
      onRoomMessage<VoiceSignal>(room, VOICE_MSG.signal, (signal) =>
        this.companions.get(signal.pair)?.peer.take(signal),
      ),
      onRoomMessage<VoiceMutesMessage>(room, VOICE_MSG.mutes, ({ players }) => {
        this.mutes = new Set(players)
        this.changed()
      }),
      () => room.onDrop.remove(dropped),
      () => room.onReconnect.remove(back),
    ]
    if (this.on) this.tellRoom()
    return () => {
      if (this.room === room) this.leave()
    }
  }

  isMuted(sessionId: string): boolean {
    const id = this.farmerOf(sessionId)?.playerId
    return id !== undefined && this.mutes.has(id)
  }

  /** Asks the server to keep this player muted, or not, for this player alone. */
  setMuted(sessionId: string, muted: boolean): void {
    if (this.room) sendIfOpen(this.room, VOICE_MSG.mute, { sessionId, muted } satisfies VoiceMuteRequest)
  }

  /**
   * Places every voice by where the characters stand and tells who is speaking and how loud they are heard; call it
   * each frame.
   */
  update(now: number, speaking: (sessionId: string, volume: number) => void): void {
    const me = this.room && this.farmerOf(this.room.sessionId)
    if (!me) return
    for (const { sessionId, speaker } of this.companions.values()) {
      const other = this.farmerOf(sessionId)
      if (!speaker || !other) continue
      speaker.place(me, other, this.mutes.has(other.playerId))
      const volume = speaker.heardVolume(now)
      if (volume > 0) speaking(sessionId, volume)
    }
  }

  private leave(): void {
    for (const stop of this.stopRoom.splice(0)) stop()
    this.mic.close()
    this.partAll()
    this.room = undefined
  }

  private meet({ pair, sessionId, offers }: VoicePairedMessage): void {
    if (!this.on || this.companions.has(pair)) return
    const companion: Companion = {
      sessionId,
      failed: false,
      peer: new VoicePeer(this.parts.connection(), offers, {
        describe: (description) => this.queue.describe(pair, description),
        candidate: (candidate) => this.queue.addCandidate(pair, candidate),
        heard: (track) => {
          companion.speaker?.destroy()
          companion.speaker = this.parts.speaker(track)
        },
        failed: () => {
          companion.failed = true
          this.onFailed?.(sessionId)
        },
      }),
    }
    companion.peer.say(this.track)
    this.companions.set(pair, companion)
    this.sender ??= setInterval(() => this.sendNext(), VOICE_SIGNAL_EVERY_MS)
  }

  private part(pair: string): void {
    const companion = this.companions.get(pair)
    if (!companion) return
    this.companions.delete(pair)
    this.queue.drop(pair)
    companion.peer.close()
    companion.speaker?.destroy()
    if (this.companions.size > 0) return
    clearInterval(this.sender)
    this.sender = undefined
  }

  private partAll(): void {
    for (const pair of [...this.companions.keys()]) this.part(pair)
  }

  /** Off and on again at the server: it introduces everyone near anew. */
  private meetAgain(): void {
    this.partAll()
    if (!this.room) return
    sendIfOpen(this.room, VOICE_MSG.set, { on: false } satisfies VoiceSetRequest)
    this.tellRoom()
  }

  private tellRoom(): void {
    if (this.room) sendIfOpen(this.room, VOICE_MSG.set, { on: this.on } satisfies VoiceSetRequest)
  }

  private sendNext(): void {
    const signal = this.queue.next()
    if (signal && this.room) sendIfOpen(this.room, VOICE_MSG.signal, signal)
  }

  private farmerOf(sessionId: string): FarmerView | undefined {
    return (this.room?.state as { farmers?: Map<string, FarmerView> } | undefined)?.farmers?.get(sessionId)
  }

  private changed(): void {
    for (const listener of this.listeners) listener()
  }
}
