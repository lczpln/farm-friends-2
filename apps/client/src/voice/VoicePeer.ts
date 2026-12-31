import type { VoiceCandidate, VoiceDescription, VoiceSignal } from '@ff2/shared'
import {
  VOICE_CONNECT_TIMEOUT_MS,
  VOICE_DESCRIPTION_WAIT_MS,
  VOICE_DETACH_TIMEOUT_MS,
  VOICE_DISCONNECTED_MS,
} from '../constants/voice'

export interface VoicePeerHooks {
  queueDelay: () => number
  describe: (description: VoiceDescription) => void
  candidate: (candidate: VoiceCandidate) => void
  /** The other player's voice arrived. */
  heard: (track: MediaStreamTrack) => void
  connected: () => void
  failed: (reason: 'setup' | 'transport' | 'track') => void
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
  private negotiating = true
  private hasRemoteIce = false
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
        ...(candidate.usernameFragment && { usernameFragment: candidate.usernameFragment }),
      })
    }
    connection.ontrack = ({ track }) => hooks.heard(track)
    connection.onconnectionstatechange = () => this.follow(connection.connectionState)
    // ICE cannot repair missing descriptions or a stalled browser setup step.
    this.waitForSignal(() => this.setupFailed())
    if (offers) {
      this.line = connection.addTransceiver('audio', { direction: 'sendrecv' })
      this.offer()
    }
  }

  /** What this side says: its microphone, or null while muted. */
  say(track: MediaStreamTrack | null): void {
    if (this.closed || this.track === track) return
    this.track = track
    // A door or out-of-range move must not wait behind a pending SDP or candidate.
    if (track === null) void this.detach()
    else this.run(() => this.replace())
  }

  private async detach(): Promise<void> {
    const guard = setTimeout(() => this.trackLost(), VOICE_DETACH_TIMEOUT_MS)
    await this.replace()
    clearTimeout(guard)
  }

  trackLost(): void {
    if (this.closed) return
    this.close()
    this.hooks.failed('track')
  }

  /** A suspended page can miss the state change. Healthy connections keep playing. */
  resume(): void {
    if (this.closed) return
    const state = this.connection.connectionState
    if (state === 'closed') this.trackLost()
    else if (state === 'connected' || !this.retried) this.follow(state)
  }

  private async replace(): Promise<void> {
    try {
      await this.line?.sender.replaceTrack(this.track)
    } catch {
      // In particular, never leave a live microphone attached if detaching it was refused.
      this.trackLost()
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
    if (this.closed) return
    this.closed = true
    clearTimeout(this.timer)
    this.connection.onicecandidate = this.connection.ontrack = this.connection.onconnectionstatechange = null
    this.connection.close()
  }

  private async add(candidate: VoiceCandidate): Promise<void> {
    try {
      await this.connection.addIceCandidate(candidate)
      if (candidate.candidate) this.receivedIce()
    } catch {
      // One stale candidate must not discard its whole batch or prevent the answer.
    }
  }

  private receivedIce(): void {
    if (this.closed || this.hasRemoteIce) return
    this.hasRemoteIce = true
    if (!this.negotiating && this.connection.connectionState !== 'connected') {
      clearTimeout(this.timer)
      this.wait()
    }
  }

  private async accept(description: VoiceDescription): Promise<void> {
    // The server lets each side send either kind: an unexpected one is ignored.
    if ((description.type === 'offer') === this.offers) return
    await this.connection.setRemoteDescription(description)
    if (this.closed) return
    if (/^a=candidate:/m.test(description.sdp)) this.receivedIce()
    for (const candidate of this.early.splice(0)) await this.add(candidate)
    if (!this.offers) await this.answer()
    if (this.closed || !this.negotiating) return
    this.negotiating = false
    clearTimeout(this.timer)
    if (this.hasRemoteIce) this.wait()
    else this.waitForSignal(() => this.retry())
  }

  private async answer(): Promise<void> {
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
    if (state === 'connected' || state === 'failed') this.negotiating = false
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
      this.hooks.failed('transport')
      return
    }
    this.retried = true
    if (this.connection.remoteDescription && !this.hasRemoteIce) this.waitForSignal(() => this.setupFailed())
    else this.wait()
    if (this.offers) this.offer({ iceRestart: true })
  }

  private wait(): void {
    this.timer = setTimeout(() => this.retry(), VOICE_CONNECT_TIMEOUT_MS)
  }

  private waitForSignal(expire: () => void): void {
    // Other introductions can arrive after this one. Allow a paced queue in each direction.
    this.timer = setTimeout(() => {
      const extra = this.hooks.queueDelay() * (this.offers ? 2 : 1)
      if (extra) this.timer = setTimeout(expire, extra)
      else expire()
    }, VOICE_DESCRIPTION_WAIT_MS)
  }

  private setupFailed(): void {
    if (this.closed || this.connection.connectionState === 'connected') return
    clearTimeout(this.timer)
    this.hooks.failed('setup')
  }

  private run(step: () => Promise<void> | undefined): void {
    this.steps = this.steps.then(() => (this.closed ? undefined : step())).catch(() => this.setupFailed())
  }
}
