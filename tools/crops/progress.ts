/**
 * Player progress in the simulations, with the game's own rules (@ff2/shared progress/): the Nível curve
 * (old game's L^3 + 4L, x8, no cap) and rested XP (time away doubles harvest XP while the pool lasts).
 */
import {
  type LevelProgress,
  MINUTE_MS,
  addFarmXp,
  addHarvestXp,
  emptyJar,
  seePlayer,
  totalXpToReach,
} from '@ff2/shared'

const START_PLOTS = 4
const LEVELS_PER_PLOT = 2
const MAX_PLOTS = 20

/** Plots grow as the player clears land (design 4); assumed 4 at start, +1 every 2 levels, up to 20. */
export function plotsFor(level: number): number {
  return Math.min(MAX_PLOTS, START_PLOTS + Math.floor(level / LEVELS_PER_PLOT))
}

/** One simulated player's Nível, played by the game's rules; time is in minutes from the start of the run. */
export class Progress {
  private readonly state: LevelProgress = { level: 1, xp: 0, restedXp: 0, jar: emptyJar() }

  constructor(readonly rested = true) {}

  get level(): number {
    return this.state.level
  }

  /** Total XP earned since level 1. */
  get totalXp(): number {
    return totalXpToReach(this.state.level) + this.state.xp
  }

  /** The player is in the game at `minute`: time away since the last sighting fills the rested pool. */
  see(minute: number): void {
    if (this.rested) seePlayer(this.state, minute * MINUTE_MS)
  }

  /** A harvest's XP (doubled while the rested pool lasts). Returns the XP added. */
  harvest(amount: number): number {
    const before = this.totalXp
    if (this.rested) addHarvestXp(this.state, amount)
    else addFarmXp(this.state, amount)
    return this.totalXp - before
  }

  /** XP from work outside farming (never rested). */
  work(amount: number): void {
    addFarmXp(this.state, amount)
  }
}
