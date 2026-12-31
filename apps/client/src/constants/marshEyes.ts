import { LIGHT_MAP_DEPTH, NIGHT_EFFECT_OVER_MAP } from './lighting'

/** The pairs of eyes that blink in the Brejo's water at night. */
export const MARSH_EYES = {
  /**
   * The marsh cells they look out of, clear of everything that could stand in front of them: what lifts them out of
   * the night (`glow`) is drawn over it all, so nothing could hide them (marshEyes.test.ts).
   */
  cells: [
    [5, 7],
    [11, 5],
    [14, 5],
    [11, 16],
    [12, 12],
    [6, 12],
    [9, 2],
  ],
  /** How far over their cell's middle they look out (world px). */
  rise: 18,
  /**
   * The night falls on them as on everything else (Lucas 2026-12-30). This share of their own colour comes back over
   * the light map, or they turn grey and get lost in the rain (critic). It can never pass the drawing's own colour.
   */
  glow: { alpha: 0.22, depth: LIGHT_MAP_DEPTH + NIGHT_EFFECT_OVER_MAP },
  /** One pair's blink: how slow it goes, how far apart the pairs are in it, and how much of it they are shut. */
  blink: { paceMs: 670, apart: 1.6, shutBelow: 0.1 },
} as const
