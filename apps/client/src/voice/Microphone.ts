import { MIC_CONSTRAINTS } from '../constants/voice'
import type { MediaChannel } from '../audio/mediaUnlock'

export type MicOutcome = 'open' | 'denied' | 'unsupported' | 'cancelled'

/** The part of `navigator.mediaDevices` used here; missing on a page without https. */
type MediaDevicesLike = Pick<MediaDevices, 'getUserMedia'>

/**
 * This player's microphone. Muting closes it for real (the browser's recording mark goes, and an iPhone gives the
 * game's sound its volume back); only the player's own tap opens it again.
 */
export class Microphone {
  private stream: MediaStream | undefined
  /** Goes up at every close, so a permission answered late never opens a mic that was closed meanwhile. */
  private round = 0

  constructor(
    private readonly channel: MediaChannel,
    /** The microphone opened (its track) or closed (null), also when the device takes it away. */
    private readonly onChange: (track: MediaStreamTrack | null) => void,
    private readonly devices: MediaDevicesLike | undefined = globalThis.navigator?.mediaDevices,
  ) {}

  get isOpen(): boolean {
    return this.stream !== undefined
  }

  async open(): Promise<MicOutcome> {
    if (this.stream) return 'open'
    if (!this.devices) return 'unsupported'
    const round = ++this.round
    this.channel.setCapturing(true)
    let stream: MediaStream
    try {
      stream = await this.devices.getUserMedia(MIC_CONSTRAINTS)
    } catch {
      if (round === this.round) this.channel.setCapturing(false)
      return round === this.round ? 'denied' : 'cancelled'
    }
    const track = stream.getAudioTracks()[0]
    if (round !== this.round || !track) {
      stopTracks(stream)
      return 'cancelled'
    }
    this.stream = stream
    track.onended = () => this.close()
    this.onChange(track)
    return 'open'
  }

  close(): void {
    this.round++
    const { stream } = this
    this.stream = undefined
    if (stream) {
      this.onChange(null)
      stopTracks(stream)
    }
    this.channel.setCapturing(false)
  }
}

function stopTracks(stream: MediaStream): void {
  for (const track of stream.getTracks()) track.stop()
}
