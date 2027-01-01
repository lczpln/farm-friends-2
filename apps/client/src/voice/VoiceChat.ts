import type { Room } from '@colyseus/sdk'
import {
  BREJO_MSG,
  TRAVEL_MSG,
  VOICE_DISTANCE,
  VOICE_MSG,
  VOICE_PAIRING,
  type EnterReply,
  type FarmerView,
  type PlayerId,
  type TravelReply,
  type VoiceMuteRequest,
  type VoiceMutesMessage,
  type VoicePairedMessage,
  type VoicePartedMessage,
  type VoiceSetRequest,
  type VoiceRetryRequest,
  type VoiceSignal,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { resumeOnInteraction } from '../view/resumeOnInteraction'
import type { MediaChannel } from '../audio/mediaUnlock'
import { voiceGain } from '../audio/soundSettings'
import { VOICE_ICE_SERVERS, VOICE_SIGNAL_EVERY_MS, VOICE_TRAVEL_MAX_MS } from '../constants/voice'
import { onRoomMessage } from '../net/onRoomMessage'
import { sendIfOpen } from '../net/sendIfOpen'
import { SoundPrefs } from '../state/SoundPrefs'
import { lowerGameWhileCapturing } from './gameUnderMic'
import { Microphone, type MicOutcome } from './Microphone'
import { SignalQueue } from './SignalQueue'
import { VoicePeer } from './VoicePeer'
import { VoiceRecovery } from './VoiceRecovery'
import { VoiceSpeaker } from './VoiceSpeaker'

const REGISTRY_KEY = 'voiceChat'

/** What a room must offer to carry voice. */
export type VoiceRoom = Pick<Room, 'onMessage' | 'send' | 'sessionId' | 'state' | 'onDrop' | 'onReconnect' | 'onLeave'>

/** One player in the same area this player is connected to. */
interface Companion {
  sessionId: string
  generation: number
  peer: VoicePeer
  speaker?: VoiceSpeaker
  incoming?: MediaStreamTrack
}

export interface VoiceChatParts {
  page?: Document
  mic: (onChange: (track: MediaStreamTrack | null) => void) => Microphone
  connection: () => RTCPeerConnection
  speaker: (track: MediaStreamTrack) => VoiceSpeaker
  /** Whether the player left voice on, kept on this device. */
  kept: { on: boolean }
}

/**
 * Proximity voice for the whole game (#661): on from the start, so a player hears who is near without a microphone
 * (#696), until turned off in the menu, which this device remembers. It connects to whoever the server pairs in the
 * room on screen. A live microphone can follow its player on a confirmed trip. It closes on a drop, a terminal exit,
 * a failed trip or backgrounding. Neither a new login nor a new map can open it.
 */
export class VoiceChat {
  private on: boolean
  private room: VoiceRoom | undefined
  private accepting = false
  private enteringArea: string | undefined
  private transfer: { playerId: PlayerId; timeout: ReturnType<typeof setTimeout> } | undefined
  private stopRoom: (() => void)[] = []
  private readonly companions = new Map<string, Companion>()
  private readonly queue = new SignalQueue()
  private readonly recovery = new VoiceRecovery()
  private mutes: ReadonlySet<string> = new Set()
  private readonly mic: Microphone
  private track: MediaStreamTrack | null = null
  private readonly listeners = new Set<() => void>()
  private registration: ReturnType<typeof setTimeout> | undefined
  private sender: ReturnType<typeof setInterval> | undefined
  /** No direct connection with this seat's player (the scene tells the player). */
  onFailed: ((sessionId: string) => void) | undefined

  constructor(private readonly parts: VoiceChatParts) {
    this.on = parts.kept.on
    this.mic = parts.mic((track) => {
      this.track = track
      for (const { peer, sessionId } of this.companions.values()) {
        peer.say(track && this.near(sessionId) ? track : null)
      }
      this.changed()
    })
    const { page } = parts
    if (page) {
      resumeOnInteraction(() => {
        for (const { speaker } of this.companions.values()) speaker?.resume()
      }, page)
      page.addEventListener('visibilitychange', () => {
        if (page.visibilityState === 'hidden') this.closeMic()
        else for (const { peer } of this.companions.values()) peer.resume()
      })
    }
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
      page: document,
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
      this.closeMic()
      this.partAll()
    }
    this.tellRoom()
    this.changed()
  }

  /** The player's tap on the microphone: also turns voice back on, once the browser lets it record. */
  async openMic(): Promise<MicOutcome> {
    if (!this.accepting) return 'cancelled'
    const outcome = await this.mic.open()
    if (outcome !== 'open') return outcome
    if (!this.on) this.setOn(true)
    return outcome
  }

  closeMic(): void {
    clearTimeout(this.transfer?.timeout)
    this.transfer = undefined
    this.mic.close()
  }

  /** Every map uses this when joining fails, including a login redirect or a retry. */
  cancelTravel(): void {
    if (this.transfer) this.closeMic()
  }

  /** Voice in this map's room, until the returned call (the scene ending). */
  enter(room: VoiceRoom, playerId: PlayerId): () => void {
    if (this.room) this.leave()
    if (this.transfer) {
      if (this.transfer.playerId !== playerId) this.closeMic()
      else {
        clearTimeout(this.transfer.timeout)
        this.transfer = undefined
      }
    }
    this.room = room
    this.accepting = true
    let traveled = false
    const dropped = () => {
      this.accepting = false
      this.closeMic()
      this.partAll()
    }
    const back = () => {
      if (traveled || this.room !== room) return
      this.accepting = true
      this.tellRoom()
    }
    const ended = () => {
      // A takeover leaves the game on the old scene with the "Jogar aqui" panel.
      // Shut down now, including any unanswered permission request.
      if (this.room === room) this.leave()
    }
    const travel = () => {
      if (!this.accepting) return
      traveled = true
      this.accepting = false
      this.partAll()
      // Only a track already recording may cross a door. A pending permission belongs to the old map.
      if (!this.mic.isOpen) return this.closeMic()
      this.transfer = { playerId, timeout: setTimeout(() => this.cancelTravel(), VOICE_TRAVEL_MAX_MS) }
    }
    room.onDrop(dropped)
    room.onReconnect(back)
    room.onLeave(ended)
    this.stopRoom = [
      onRoomMessage<EnterReply>(room, TRAVEL_MSG.entered, ({ area, refused }) => {
        if (!refused) this.enterArea(area)
      }),
      onRoomMessage<TravelReply>(room, TRAVEL_MSG.traveled, ({ mapId }) => {
        if (mapId) travel()
      }),
      onRoomMessage(room, BREJO_MSG.rescued, travel),
      onRoomMessage<VoicePairedMessage>(room, VOICE_MSG.paired, (message) => this.meet(message)),
      onRoomMessage<VoicePartedMessage>(room, VOICE_MSG.parted, ({ pair, retrying }) => this.part(pair, retrying)),
      onRoomMessage<VoiceSignal>(room, VOICE_MSG.signal, (signal) =>
        this.companions.get(signal.pair)?.peer.take(signal),
      ),
      onRoomMessage<VoiceMutesMessage>(room, VOICE_MSG.mutes, ({ players }) => {
        clearTimeout(this.registration)
        this.mutes = new Set(players)
        this.changed()
      }),
      () => room.onLeave.remove(ended),
      () => room.onDrop.remove(dropped),
      () => room.onReconnect.remove(back),
    ]
    if (this.on) this.tellRoom()
    return () => {
      if (this.room === room) this.leave(!!this.transfer)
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
    const me = this.listener()
    for (const companion of this.companions.values()) {
      const { sessionId, incoming, peer } = companion
      if (incoming?.readyState === 'ended') {
        companion.incoming = undefined
        companion.speaker?.destroy()
        companion.speaker = undefined
        peer.trackLost()
        continue
      }
      // Idle, muted peers need neither distance calculations nor an audio graph.
      if (!this.track && (!incoming || incoming.muted) && !companion.speaker) continue
      const other = this.farmerOf(sessionId)
      const near = me && other && inRange(me, other)
      peer.say(near ? this.track : null)
      if (!near || !incoming || incoming.muted) {
        companion.speaker?.destroy()
        companion.speaker = undefined
        continue
      }
      const muted = this.mutes.has(other.playerId)
      if (muted && !companion.speaker) continue
      const speaker = (companion.speaker ??= this.parts.speaker(incoming))
      speaker.place(me, other, muted)
      if (muted) continue
      const volume = speaker.heardVolume(now)
      if (volume > 0) speaking(sessionId, volume)
    }
  }

  private leave(traveling = false): void {
    this.accepting = false
    for (const stop of this.stopRoom.splice(0)) stop()
    if (!traveling) this.closeMic()
    this.partAll()
    this.room = undefined
    this.enteringArea = undefined
  }

  private meet({ pair, sessionId, offers, generation }: VoicePairedMessage): void {
    if (!this.accepting || !this.on || this.companions.has(pair)) return
    // A lost part must not leave two live connections to the same seat, even on a late re-delivery.
    for (const [id, other] of this.companions) {
      if (other.sessionId !== sessionId) continue
      if (other.generation >= generation) return
      this.part(id, true)
    }
    const introducedAt = performance.now()
    const companion: Companion = {
      sessionId,
      generation,
      peer: new VoicePeer(this.parts.connection(), offers, {
        queueDelay: () => Math.max(0, this.companions.size - 1) * VOICE_SIGNAL_EVERY_MS,
        describe: (description) => this.queue.describe(pair, description),
        candidate: (candidate) => this.queue.addCandidate(pair, candidate),
        heard: (track) => {
          companion.speaker?.destroy()
          companion.speaker = undefined
          companion.incoming = track
        },
        connected: () => this.recovery.cancel(pair, sessionId),
        failed: (reason) => {
          const warn = this.recovery.failed(pair, sessionId, reason !== 'transport', performance.now() - introducedAt)
          if (warn && this.near(sessionId)) this.onFailed?.(sessionId)
        },
      }),
    }
    if (this.track && this.near(sessionId)) companion.peer.say(this.track)
    this.companions.set(pair, companion)
    this.sender ??= setInterval(() => this.sendNext(), VOICE_SIGNAL_EVERY_MS)
  }

  private part(pair: string, replacing = false): void {
    const companion = this.companions.get(pair)
    if (!companion) return
    this.companions.delete(pair)
    this.queue.drop(pair)
    this.recovery.cancel(pair, companion.sessionId, replacing)
    companion.peer.close()
    companion.speaker?.destroy()
    if (this.companions.size > 0) return
    clearInterval(this.sender)
    this.sender = undefined
  }

  private partAll(): void {
    clearTimeout(this.registration)
    for (const pair of [...this.companions.keys()]) this.part(pair)
  }

  /** A farm interior uses the same room. Silence its previous area even before the state patch arrives. */
  private enterArea(area: string): void {
    if (!this.mic.isOpen) this.closeMic()
    this.enteringArea = area
    for (const companion of this.companions.values()) {
      companion.peer.say(null)
      companion.speaker?.destroy()
      companion.speaker = undefined
    }
  }

  private listener(): FarmerView | undefined {
    const me = this.room && this.farmerOf(this.room.sessionId)
    if (this.enteringArea !== undefined && me?.area !== this.enteringArea) return undefined
    this.enteringArea = undefined
    return me
  }

  private near(sessionId: string): boolean {
    const me = this.listener()
    const other = this.farmerOf(sessionId)
    return !!me && !!other && inRange(me, other)
  }

  /** The room replies with our mute list even if we're alone. A lost registration leaves no peer to retry it. */
  private tellRoom(wait: number = VOICE_PAIRING.retryMs): void {
    clearTimeout(this.registration)
    if (!this.room || !this.accepting) return
    if (this.on) this.registration = setTimeout(() => this.tellRoom(Math.min(wait * 2, VOICE_PAIRING.retryMaxMs)), wait)
    const message: VoiceSetRequest = this.on ? { on: true, area: true } : { on: false }
    sendIfOpen(this.room, VOICE_MSG.set, message)
  }

  private sendNext(): void {
    if (!this.room) return
    const signal = this.queue.next()
    if (signal) {
      sendIfOpen(this.room, VOICE_MSG.signal, signal)
      return
    }
    const pair = this.recovery.next()
    if (pair) sendIfOpen(this.room, VOICE_MSG.retry, { pair } satisfies VoiceRetryRequest)
  }

  private farmerOf(sessionId: string): FarmerView | undefined {
    return (this.room?.state as { farmers?: Map<string, FarmerView> } | undefined)?.farmers?.get(sessionId)
  }

  private changed(): void {
    for (const listener of this.listeners) listener()
  }
}

/** Both directions fail closed on a missing position or a change of area, even before the next server check. */
function inRange(a: FarmerView, b: FarmerView): boolean {
  return a.area === b.area && Math.hypot(a.x - b.x, a.y - b.y) < VOICE_DISTANCE.silentTiles
}
