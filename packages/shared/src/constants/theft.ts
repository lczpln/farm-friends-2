/**
 * Crop theft between friends (#191): a visiting friend takes one unit from a ripe plot while a bar fills; the owner
 * can catch them in the act. Spice between friends that never speeds up the curve.
 */
export const THEFT = {
  minLevel: 8,
  /** How long the bar takes to fill over the plot (ms); moving or being caught breaks it. */
  takeMs: 3_000,
  catchTiles: 1.2,
  /** Units one theft takes from the plot's harvest. */
  units: 1,
  /** Thefts one player may do per Brasília day, from everyone together. */
  perThiefDay: 5,
  /** Thefts one player may suffer per Brasília day, from everyone together. */
  perVictimDay: 3,
  /** How far the thief may drift from where the bar started before it breaks (tiles): a step is a move. */
  stillTiles: 0.1,
} as const
