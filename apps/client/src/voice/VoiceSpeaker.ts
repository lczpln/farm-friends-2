import type { Vec2 } from '@ff2/shared'
import { VOICE_SOUND, VOICE_SPEAKING } from '../constants/voice'
import { voicePan, voiceToneHz, voiceVolume } from './voiceDistance'

/** One incoming voice on this device: how loud, how muffled and from which side, by where the two characters stand. */
export class VoiceSpeaker {
  private readonly source: MediaStreamAudioSourceNode
  private readonly meter: AnalyserNode
  private readonly tone: BiquadFilterNode
  private readonly gain: GainNode
  private readonly side: StereoPannerNode
  private readonly samples = new Float32Array(VOICE_SPEAKING.samples)
  /** Chrome feeds a remote stream to Web Audio only while some element plays it too; this one stays silent. */
  private readonly pump: HTMLAudioElement
  private lastLoudAt = -Infinity
  private nextCheck = 0
  /** What each setting is sliding to: asking again every frame would pile up work in the audio engine. */
  private readonly targets = new Map<AudioParam, number>()
  private volume = 0

  constructor(
    private readonly context: AudioContext,
    track: MediaStreamTrack,
    out: AudioNode,
  ) {
    const stream = new MediaStream([track])
    this.pump = new Audio()
    this.pump.muted = true
    this.pump.srcObject = stream
    this.resume()
    this.source = context.createMediaStreamSource(stream)
    this.meter = context.createAnalyser()
    this.meter.fftSize = VOICE_SPEAKING.samples
    this.tone = context.createBiquadFilter()
    this.tone.type = 'lowpass'
    this.gain = context.createGain()
    this.gain.gain.value = 0
    this.side = context.createStereoPanner()
    this.source.connect(this.meter)
    this.source.connect(this.tone).connect(this.gain).connect(this.side).connect(out)
  }

  /** An autoplay refusal or a suspended phone can leave this paused until the next gesture. */
  resume(): void {
    if (this.pump.srcObject && this.pump.paused) this.pump.play().catch(() => undefined)
  }

  /** Follows the two characters; a voice this player muted is silent wherever it comes from. */
  place(listener: Readonly<Vec2>, speaker: Readonly<Vec2>, muted: boolean): void {
    const tiles = Math.hypot(speaker.x - listener.x, speaker.y - listener.y)
    this.volume = muted ? 0 : voiceVolume(tiles)
    this.slide(this.gain.gain, this.volume)
    this.slide(this.tone.frequency, voiceToneHz(tiles))
    this.slide(this.side.pan, voicePan(listener, speaker))
  }

  /** How loud this voice is heard now: 0 while they say nothing. */
  heardVolume(now: number): number {
    if (this.volume === 0 || now < this.nextCheck) return 0
    this.meter.getFloatTimeDomainData(this.samples)
    let power = 0
    for (const sample of this.samples) power += sample * sample
    if (Math.sqrt(power / this.samples.length) >= VOICE_SPEAKING.level) this.lastLoudAt = now
    if (now - this.lastLoudAt <= VOICE_SPEAKING.holdMs) return this.volume
    this.nextCheck = now + VOICE_SPEAKING.quietCheckMs
    return 0
  }

  destroy(): void {
    this.source.disconnect()
    this.tone.disconnect()
    this.gain.disconnect()
    this.side.disconnect()
    this.pump.pause()
    this.pump.srcObject = null
  }

  private slide(param: AudioParam, value: number): void {
    if (this.targets.get(param) === value) return
    this.targets.set(param, value)
    param.setTargetAtTime(value, this.context.currentTime, VOICE_SOUND.slideSeconds)
  }
}
