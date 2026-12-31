import { VOICE_SIGNAL_LIMITS, type VoiceCandidate, type VoiceDescription, type VoiceSignal } from '@ff2/shared'

/**
 * Connection setup waiting to go out, one message per `next()`: a pair's description goes first and its candidates
 * travel together, so meeting a crowd never floods the room (which closes a client that sends too much).
 */
export class SignalQueue {
  private readonly waiting = new Map<string, { description?: VoiceDescription; candidates: VoiceCandidate[] }>()

  describe(pair: string, description: VoiceDescription): void {
    this.of(pair).description = description
  }

  addCandidate(pair: string, candidate: VoiceCandidate): void {
    this.of(pair).candidates.push(candidate)
  }

  drop(pair: string): void {
    this.waiting.delete(pair)
  }

  next(): VoiceSignal | undefined {
    const first = this.waiting.entries().next().value
    if (!first) return undefined
    const [pair, { description, candidates }] = first
    const limit = description ? VOICE_SIGNAL_LIMITS.candidatesWithDescription : VOICE_SIGNAL_LIMITS.candidatesPerMessage
    const now = candidates.splice(0, limit)
    this.waiting.delete(pair)
    // What is left goes to the back of the line: every pair gets its turn.
    if (candidates.length > 0) this.waiting.set(pair, { candidates })
    return { pair, ...(description && { description }), ...(now.length > 0 && { candidates: now }) }
  }

  private of(pair: string) {
    let entry = this.waiting.get(pair)
    if (!entry) {
      entry = { candidates: [] }
      this.waiting.set(pair, entry)
    }
    return entry
  }
}
