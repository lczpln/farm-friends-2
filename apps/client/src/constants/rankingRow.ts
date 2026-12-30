import { atDensity } from '@ff2/shared'

/** One line of a ranking on a sheet's paper: place, head, name (over a quieter detail) and the amount. Screen px. */
export const RANKING_ROW = {
  /** Room for the head, and for the name over the detail. */
  height: atDensity(22),
  gap: atDensity(3),
  /** Between the name and the detail under it. */
  lineGap: 0,
  placeWidth: atDensity(12),
  cellGap: atDensity(3),
  /** The reader's own row sits on warmer paper. */
  ownBand: { colour: 0xeab550, alpha: 0.6, inset: atDensity(1), edge: { colour: 0xb98238, width: atDensity(0.5) } },
  ink: 0x3a2414,
  detailInk: 0x7a5a3a,
  /** The draw order over the bag sheet's paper (BAG_LAYER.paper is 23, its icons 28). */
  layer: { band: 25, ink: 28 },
  feel: {
    /** Rows pop in one after another, each rising this far. */
    staggerMs: 30,
    popMs: 160,
    rise: atDensity(3),
    /** The reader's own row swells once when it shows. */
    ownPulseDelayMs: 250,
  },
} as const
