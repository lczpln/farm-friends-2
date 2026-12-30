import { VOICE_PAIRING } from '@ff2/shared'
import { VOICE_CONNECT_TIMEOUT_MS, VOICE_RETRY_MAX_MS } from '../constants/voice'

/**
 * A failed pair gets a new id on each attempt, but the wait belongs to the same two seats. A late connection
 * cancels both its timer and a request still waiting its turn in the paced signaling queue.
 */
export class VoiceRecovery {
  private readonly delay = new Map<string, number>()
  private readonly pending = new Map<string, ReturnType<typeof setTimeout>>()
  private readonly ready = new Set<string>()

  /** True on the first failure of a series, so a player never gets a stream of notices. */
  failed(pair: string, seat: string): boolean {
    if (this.pending.has(pair)) return false
    const wait = this.delay.get(seat) ?? VOICE_PAIRING.retryMs
    this.delay.set(seat, Math.min(wait * 2, VOICE_RETRY_MAX_MS))
    this.schedule(pair, wait)
    return wait === VOICE_PAIRING.retryMs
  }

  cancel(pair: string, seat: string, replacing = false): void {
    clearTimeout(this.pending.get(pair))
    this.pending.delete(pair)
    this.ready.delete(pair)
    if (!replacing) this.delay.delete(seat)
  }

  next(): string | undefined {
    const pair = this.ready.values().next().value
    if (!pair) return
    this.ready.delete(pair)
    // The server normally answers immediately with a replacement, but a rate-limited request may be lost.
    this.schedule(pair, VOICE_CONNECT_TIMEOUT_MS)
    return pair
  }

  private schedule(pair: string, wait: number): void {
    this.pending.set(
      pair,
      setTimeout(() => this.ready.add(pair), wait),
    )
  }
}
