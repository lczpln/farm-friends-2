import { REACTION_MS, type ReactionId } from '@ff2/shared'

/** When the player's own stickers go out: one at a time, and one picked too soon follows the one on show. */
export class ReactionPace {
  private freeAt = 0
  private waiting: ReactionId | undefined

  /** The last one picked is the one that comes next. */
  pick(id: ReactionId): void {
    this.waiting = id
  }

  /** The one to send now, if any. */
  next(now: number): ReactionId | undefined {
    if (!this.waiting || now < this.freeAt) return undefined
    const id = this.waiting
    this.waiting = undefined
    this.freeAt = now + REACTION_MS
    return id
  }
}
