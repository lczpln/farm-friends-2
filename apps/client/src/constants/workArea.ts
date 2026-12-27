import { ART_DENSITY, atDensity, type AreaTool, type WorkAreaShape } from '@ff2/shared'
import { ACTION, type ActionId } from './interaction'

/** The tool each area action belongs to (#401): the hoe tills, the can waters. */
export const AREA_TOOL_OF: Partial<Record<ActionId, AreaTool>> = {
  [ACTION.till]: 'enxada',
  [ACTION.water]: 'regador',
}

/** How a bigger area lands (#401): one swing, the cells bursting from the centre out. */
export const AREA_FEEL = {
  /** Between one cell's effect and the next, from the centre out. */
  staggerMs: 40,
  /** Screen shake per shape index (line, cross, 3x3, 5x5), in screen art px; a single plot shakes nothing. */
  shakePx: [0, 2, 3, 4, 5] as readonly number[],
  shakeMs: 90,
  /** Each step up in size plays the tap this many semitones higher (back to the base on one plot). */
  semitonesPerSize: 2,
  /** A new pick flashes its shape on the ground under the farmer's next work. */
  flashMs: 400,
  /** Holding the chip's slot this long opens the fan of shapes (the game's long press). */
  longPressMs: 400,
} as const

/** The area slot on the tool chip and its fan of shapes (#401). */
export const AREA_SLOT = {
  key: 'hud-area-slot',
  size: atDensity(16),
  /**
   * The glyph: one small iso diamond per plot (rows of screen px, widest in the middle), stepped as on the ground with
   * at least one art px of air between plots, each shape at its own size so it fills about three quarters of the slot
   * (critic r2: readable blind in a second).
   */
  dotKey: 'hud-area-glyph',
  glyph: {
    one: { rows: [4, 8, 12, 16, 16, 12, 8, 4], stepX: 0, stepY: 0 },
    line: { rows: [2, 6, 10, 6, 2], stepX: 7, stepY: 4 },
    cross: { rows: [2, 6, 10, 6, 2], stepX: 7, stepY: 4 },
    square: { rows: [2, 6, 2], stepX: 5, stepY: 3 },
    block: { rows: [2, 2], stepX: 3, stepY: 2 },
  } as Readonly<Record<WorkAreaShape, { rows: readonly number[]; stepX: number; stepY: number }>>,
  /**
   * The fan above the chip: one slot per shape, this far apart, this high over the chip's top. Five of them are just as
   * wide as the hoe's chip (Lucas 2026-12-27: the shapes line up with the chip).
   */
  fanStep: atDensity(18),
  fanLift: atDensity(12),
  fanPopMs: 140,
  /**
   * A locked shape in the fan: the slot a little faint, its glyph faded behind the padlock (the visitors' padlock of
   * #405, at art scale) centred on it, and "Nível N" on paper above (critic r1, r2).
   */
  lockedAlpha: 0.8,
  lockedGlyphAlpha: 0.3,
  lockScale: ART_DENSITY,
  captionGap: atDensity(2),
} as const

export const AREA_TEXT = {
  locked: (level: number) => `Nível ${level}`,
} as const

/** The outline of the area under the cursor or the finger before the work lands (#401, the tap outline's look). */
export const AREA_PREVIEW = {
  key: 'area-preview-cell',
  skippedKey: 'area-preview-skipped',
  /** A skipped cell's line breaks every this many px. */
  dash: atDensity(4),
  /**
   * A small cream X in the middle of a skipped cell, on a dark contour (critic r2: the dashes alone vanish on wet
   * soil): arms this long from the centre, strokes this thick.
   */
  skipCross: { arm: atDensity(3), stroke: atDensity(1), contour: atDensity(0.5) },
  /** A worked cell's inside, faint. */
  fillAlpha: 0.4,
  skippedAlpha: 0.55,
  /** Cells at most (the 5x5). */
  pool: 25,
} as const
