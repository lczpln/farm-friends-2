import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { VOICE_SOUND_ID, VOICE_TEXT } from '../constants/voice'
import type { VoiceMark } from '../names/NameTag'
import type { RemoteFarmers } from '../net/RemoteFarmers'
import type { BagPanel } from '../ui/BagPanel'
import type { FarmHud } from '../ui/FarmHud'
import { MicButton } from '../ui/hud/MicButton'
import type { Toast } from '../ui/kit/Toast'
import type { MicOutcome } from './Microphone'
import { nextMusicShare } from './musicDip'
import { VoiceChat, type VoiceRoom } from './VoiceChat'

export interface SceneVoiceParts {
  room: VoiceRoom
  farmers: RemoteFarmers
  hud: FarmHud
  bag: BagPanel
  toast: Toast
  audio: GameAudio
}

export interface VoiceShown {
  /** The volume of everything the game plays (0-1), lowered while the microphone is open. */
  gameVolume: number
  mic: { x: number; y: number; open: boolean } | null
  names: { name: string; mark: VoiceMark; x: number; y: number }[]
}

/**
 * The voice chat on one map (#662, #663): the microphone button over the Bolsa, who speaks or is muted on the name
 * chips (a tap on a chip mutes that player for this one alone), and the music dipping while someone near speaks. A map
 * where players meet makes one after its HUD and updates it each frame, after the other farmers.
 */
export class SceneVoice {
  private readonly voice: VoiceChat | undefined
  private readonly button: MicButton | undefined
  private readonly speaking = new Set<string>()
  private waiting = false
  private musicShare = 1

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly parts: SceneVoiceParts,
  ) {
    this.voice = VoiceChat.of(scene.game)
    if (!this.voice) return
    const { voice } = this
    const { bag, hud, farmers, room, toast } = parts
    this.button = new MicButton(
      scene,
      () => ({ x: bag.buttonCentre().x, top: bag.buttonTop }),
      () => void this.tapMic(voice),
    )
    hud.host({
      owns: (gameObject) => this.button!.owns(gameObject) || farmers.ownsName(gameObject),
    })
    this.showMic(voice)
    const leaveRoom = voice.enter(room)
    const stopWatching = voice.watch(() => this.showMic(voice))
    voice.onFailed = (sessionId) => {
      // Someone who only listens never asked to talk: a notice for every stranger passing by would be noise.
      if (!voice.isMicOpen) return
      const name = this.nameOf(sessionId)
      if (name) toast.show(VOICE_TEXT.noConnection(name))
    }
    scene.events.once('shutdown', () => {
      stopWatching()
      voice.onFailed = undefined
      leaveRoom()
    })
  }

  /** The top of what stands at the screen's bottom right: the microphone, or the Bolsa without voice. */
  get top(): number {
    return this.button?.top ?? this.parts.bag.buttonTop
  }

  /** The microphone's left edge on the screen, or undefined without voice. */
  get left(): number | undefined {
    return this.button?.left
  }

  update(now: number, deltaMs: number): void {
    const { voice } = this
    if (!voice) return
    let loudest = 0
    this.speaking.clear()
    voice.update(now, (sessionId, volume) => {
      this.speaking.add(sessionId)
      loudest = Math.max(loudest, volume)
    })
    this.musicShare = nextMusicShare(this.musicShare, loudest, deltaMs)
    this.parts.audio.duckMusic(this.musicShare)
    const { farmers } = this.parts
    for (const sessionId of farmers.figures.keys())
      farmers.setVoiceMark(sessionId, this.markOf(voice, sessionId), () => this.toggleMute(voice, sessionId))
  }

  /** The voice chat for scripted checks: the button on the screen, the name chips in the world, the game's volume. */
  get shown(): VoiceShown {
    const { button, voice, parts } = this
    return {
      gameVolume: this.scene.sound.volume,
      mic: button && voice ? { ...button.centre, open: voice.isMicOpen } : null,
      names: [...parts.farmers.figures].flatMap(([sessionId, { name }]) => {
        const box = parts.farmers.nameBoxOf(sessionId)
        if (!box) return []
        const mark = parts.farmers.voiceMarkOf(sessionId)
        return { name, mark, x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 }
      }),
    }
  }

  private markOf(voice: VoiceChat, sessionId: string): VoiceMark {
    if (!voice.isOn) return 'off'
    if (voice.isMuted(sessionId)) return 'muted'
    return this.speaking.has(sessionId) ? 'speaking' : 'quiet'
  }

  private async tapMic(voice: VoiceChat): Promise<void> {
    const { audio } = this.parts
    if (this.waiting) return
    if (voice.isMicOpen) {
      voice.closeMic()
      audio.play(VOICE_SOUND_ID.off)
      return
    }
    this.waiting = true
    this.showMic(voice)
    const outcome = await voice.openMic()
    this.waiting = false
    this.answer(voice, outcome)
  }

  private answer(voice: VoiceChat, outcome: MicOutcome): void {
    // The map may have changed while the browser asked: this one's button is gone.
    if (voice.currentRoom !== this.parts.room) return
    this.showMic(voice)
    const { audio, toast } = this.parts
    if (outcome === 'open') audio.play(VOICE_SOUND_ID.on)
    if (outcome !== 'denied' && outcome !== 'unsupported') return
    audio.play(VOICE_SOUND_ID.denied)
    toast.show(VOICE_TEXT[outcome])
  }

  private showMic(voice: VoiceChat): void {
    this.button?.show(voice.isMicOpen ? 'open' : this.waiting ? 'waiting' : voice.isOn ? 'muted' : 'off')
  }

  private toggleMute(voice: VoiceChat, sessionId: string): void {
    const name = this.nameOf(sessionId)
    if (!name) return
    const muted = !voice.isMuted(sessionId)
    voice.setMuted(sessionId, muted)
    this.parts.audio.play(VOICE_SOUND_ID.off)
    this.parts.toast.show(muted ? VOICE_TEXT.muted(name) : VOICE_TEXT.unmuted(name))
  }

  private nameOf(sessionId: string): string | undefined {
    return this.parts.farmers.figureOf(sessionId)?.name
  }
}
