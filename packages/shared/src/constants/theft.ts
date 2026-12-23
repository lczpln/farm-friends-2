/**
 * Crop theft between friends (#191): a visiting friend takes the full yield of a ripe plot while a bar fills; the owner
 * can catch them in the act. Spice between friends that never speeds up the curve.
 */
export const THEFT = {
  minLevel: 8,
  /** How long the bar takes to fill over the plot (ms); moving or being caught breaks it. */
  takeMs: 3_000,
  catchTiles: 1.2,
  /** Thefts one player may do per Brasília day, from everyone together (#651). */
  perThiefDay: 9,
  /** Thefts one player may do per Brasília day on any single other farm; part of the nine. */
  perThiefFarmDay: 3,
  /** Share of a farm's stealable production sources that may be stolen from it per Brasília day, rounded down. */
  victimShare: 0.25,
  /** How far the thief may drift from where the bar started before it breaks (tiles): a step is a move. */
  stillTiles: 0.1,
} as const
