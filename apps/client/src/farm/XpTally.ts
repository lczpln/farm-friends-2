import type { XpGain } from '@ff2/shared'
import type { GameFeedback } from '../state/GameFeedback'

/**
 * Side work's Nível XP, shown as one "+N XP" per moment (#404): blows on a tree or casts and a catch each give a
 * fraction, so the server's gains are summed until the work's moment (the tree falls, the fish lands) and then rise
 * from there into the Nível. A new Nível shows at once with what was summed so far, so its show starts on that "+XP".
 */
export class XpTally {
  private xp = 0
  private levelsGained = 0
  private level = 0

  constructor(private readonly feedback: GameFeedback) {}

  /** Adds one answer's gain. Returns whether it crossed a Nível (then show it now). */
  add(gain: XpGain | undefined): boolean {
    if (!gain) return false
    this.xp += gain.xp
    this.levelsGained += gain.levelsGained
    this.level = gain.level
    return gain.levelsGained > 0
  }

  /** Shows what was summed rising from a screen point (px), then starts over. */
  flush(at: { x: number; y: number }): void {
    // The new Nível first: with a sheet open the XP lands at once, and its show starts as it does.
    if (this.levelsGained > 0) {
      this.feedback.emit('levelUp', { from: this.level - this.levelsGained, to: this.level })
    }
    if (this.xp > 0) this.feedback.emit('earned', { xp: this.xp, screenX: at.x, screenY: at.y })
    this.clear()
  }

  /** Forgets what was summed (the work stopped without its moment). */
  clear(): void {
    this.xp = 0
    this.levelsGained = 0
    this.level = 0
  }
}
