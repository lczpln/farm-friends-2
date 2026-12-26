import type { Vec2, XpGain } from '@ff2/shared'
import type { GameFeedback } from '../state/GameFeedback'
import { XpTally } from './XpTally'

/**
 * The Nível XP of what is being cleared, summed blow by blow on each piece (#404): it rises from the piece when that is
 * down, or at once on a new Nível.
 */
export class PieceXp {
  private readonly tallies = new Map<number, XpTally>()

  constructor(private readonly feedback: GameFeedback) {}

  /** One blow's gain; `at` is where the piece is on the screen (undefined once nothing is left of it). */
  add(pieceId: number, gain: XpGain | undefined, isDown: boolean, at: () => Vec2 | undefined): void {
    const tally = this.tallies.get(pieceId) ?? new XpTally(this.feedback)
    this.tallies.set(pieceId, tally)
    const isNewLevel = tally.add(gain)
    if (isDown || isNewLevel) this.show(pieceId, at, isDown)
  }

  /** The piece came down, by this player's blow or another's: what was summed on it rises. */
  down(pieceId: number, at: () => Vec2 | undefined): void {
    if (this.tallies.has(pieceId)) this.show(pieceId, at, true)
  }

  private show(pieceId: number, at: () => Vec2 | undefined, isDown: boolean): void {
    const tally = this.tallies.get(pieceId)!
    const screen = at()
    if (screen) tally.flush(screen)
    else tally.clear()
    if (isDown) this.tallies.delete(pieceId)
  }
}
