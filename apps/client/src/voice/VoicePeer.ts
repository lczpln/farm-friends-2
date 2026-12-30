import type { VoiceCandidate, VoiceDescription, VoiceSignal } from '@ff2/shared'
import { VOICE_CONNECT_TIMEOUT_MS, VOICE_DISCONNECTED_MS } from '../constants/voice'

export interface VoicePeerHooks {
  describe: (description: VoiceDescription) => void
  candidate: (candidate: VoiceCandidate) => void
  /** The other player's voice arrived. */
  heard: (track: MediaStreamTrack) => void
  connected: () => void
  /** No direct way between the two devices, also after a second try. */
  failed: () => void
}

/**
 * One direct voice connection to a paired player. Both sides keep one audio line open both ways from the start, so
 * opening and muting the microphone only swaps the track on it (`null` sends nothing) and never negotiates again. Only
 * the side the server chose makes offers.
 */
export class VoicePeer {
  private line: RTCRtpTransceiver | undefined
  private track: MediaStreamTrack | null = null
  /** Setup steps run one after another, in the order they came. */
  private steps: Promise<void> = Promise.resolve()
  /** Candidates that came before the description they belong to. */
  private early: VoiceCandidate[] = []
  private retried = false
  private closed = false
  private timer: ReturnType<typeof setTimeout> | undefined

  constructor(
    private readonly connection: RTCPeerConnection,
    private readonly offers: boolean,
    private readonly hooks: VoicePeerHooks,
  ) {
    connection.onicecandidate = ({ candidate }) => {
      if (!candidate?.candidate) return
      hooks.candidate({
        candidate: candidate.candidate,
        sdpMid: candidate.sdpMid,
        sdpMLineIndex: candidate.sdpMLineIndex,
      })
    }
    connection.ontrack = ({ track }) => hooks.heard(track)
    connection.onconnectionstatechange = () => this.follow(connection.connectionState)
    this.wait()
    if (offers) {
      this.line = connection.addTransceiver('audio', { direction: 'sendrecv' })
      this.offer()
    }
  }

  /** What this side says: its microphone, or null while muted. */
  say(track: MediaStreamTrack | null): void {
    if (this.track === track) return
    this.track = track
    this.run(() => this.replace())
  }

  private async replace(): Promise<void> {
    try {
      await this.line?.sender.replaceTrack(this.track)
    } catch {
      // In particular, never leave a live microphone attached if detaching it was refused.
      if (this.closed) return
      this.close()
      this.hooks.failed()
    }
  }

  take({ description, candidates }: VoiceSignal): void {
    this.run(async () => {
      if (description) await this.accept(description)
      for (const candidate of candidates ?? []) {
        if (this.connection.remoteDescription) await this.add(candidate)
        else this.early.push(candidate)
      }
    })
  }

  close(): void {
    this.closed = true
    clearTimeout(this.timer)
    this.connection.onicecandidate = this.connection.ontrack = this.connection.onconnectionstatechange = null
    this.connection.close()
  }

  private async add(candidate: VoiceCandidate): Promise<void> {
    try {
      await this.connection.addIceCandidate(candidate)
    } catch {
      // One stale candidate must not discard its whole batch or prevent the answer.
    }
  }

  private async accept(description: VoiceDescription): Promise<void> {
    // The server lets each side send either kind: an unexpected one is ignored.
    if ((description.type === 'offer') === this.offers) return
    await this.connection.setRemoteDescription(description)
    for (const candidate of this.early.splice(0)) await this.add(candidate)
    if (this.offers) return
    this.line ??= this.connection.getTransceivers()[0]
    if (this.line) {
      this.line.direction = 'sendrecv'
      await this.replace()
    }
    await this.connection.setLocalDescription()
    this.tellLocal()
  }

  private offer(options?: RTCOfferOptions): void {
    this.run(async () => {
      await this.connection.setLocalDescription(await this.connection.createOffer(options))
      this.tellLocal()
    })
  }

  private tellLocal(): void {
    const local = this.connection.localDescription
    if (!this.closed && local && (local.type === 'offer' || local.type === 'answer'))
      this.hooks.describe({ type: local.type, sdp: local.sdp })
  }

  private follow(state: RTCPeerConnectionState): void {
    if (state === 'connected') {
      clearTimeout(this.timer)
      this.retried = false
      this.hooks.connected()
    }
    if (state === 'disconnected' && !this.retried) {
      clearTimeout(this.timer)
      this.timer = setTimeout(() => this.retry(), VOICE_DISCONNECTED_MS)
    }
    if (state === 'failed') this.retry()
  }

  /** The offering side looks for another way once (a phone changing networks); then it is a failure. */
  private retry(): void {
    clearTimeout(this.timer)
    if (this.retried) {
      this.hooks.failed()
      return
    }
    this.retried = true
    this.wait()
    if (this.offers) this.offer({ iceRestart: true })
  }

  private wait(): void {
    this.timer = setTimeout(() => this.retry(), VOICE_CONNECT_TIMEOUT_MS)
  }

  private run(step: () => Promise<void> | undefined): void {
    this.steps = this.steps
      .then(() => (this.closed ? undefined : step()))
      // A step the browser refuses (the other side vanished, broken setup data) leaves no voice, never a broken game.
      .catch(() => undefined)
  }
}
