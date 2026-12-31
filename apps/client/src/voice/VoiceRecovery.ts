import { VOICE_PAIRING } from '@ff2/shared'

/**
 * A failed pair gets a new id on each attempt, but the wait belongs to the same two seats. A late connection
 * cancels both its timer and a request still waiting its turn in the paced signaling queue.
 */
export class VoiceRecovery {
  private readonly series = new Map<string, { delay: number; warned: boolean }>()
  private readonly pending = new Map<string, { timer: ReturnType<typeof setTimeout>; resend: number }>()
  private readonly ready = new Set<string>()

  /** Try a fresh negotiation once quietly. A failed transport has already had its second try. */
  failed(pair: string, seat: string, quietFirst: boolean, age: number): boolean {
    if (this.pending.has(pair)) return false
    const previous = this.series.get(seat)
    const wait = previous?.delay ?? VOICE_PAIRING.retryMs
    const warn = !previous?.warned && (!quietFirst || previous !== undefined)
    this.series.set(seat, { delay: Math.min(wait * 2, VOICE_PAIRING.retryMaxMs), warned: warn || !!previous?.warned })
    // On the first setup fault, time spent waiting for the other side counts towards the room's minimum.
    this.schedule(pair, !previous && quietFirst ? Math.max(0, wait - age) : wait)
    return warn
  }

  cancel(pair: string, seat: string, replacing = false): void {
    clearTimeout(this.pending.get(pair)?.timer)
    this.pending.delete(pair)
    this.ready.delete(pair)
    if (!replacing) this.series.delete(seat)
  }

  next(): string | undefined {
    const pair = this.ready.values().next().value
    if (!pair) return
    this.ready.delete(pair)
    // The server normally answers immediately with a replacement, but a rate-limited request may be lost.
    const wait = this.pending.get(pair)!.resend
    this.schedule(pair, wait, Math.min(wait * 2, VOICE_PAIRING.retryMaxMs))
    return pair
  }

  private schedule(pair: string, wait: number, resend: number = VOICE_PAIRING.retryMs): void {
    this.pending.set(pair, { timer: setTimeout(() => this.ready.add(pair), wait), resend })
  }
}
