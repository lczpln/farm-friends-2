import { atDensity, type AreaTool } from '@ff2/shared'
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
  /** Screen shake per shape index (line, cross, 3x3), in screen art px; a single plot shakes nothing. */
  shakePx: [0, 2, 3, 4] as readonly number[],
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
  size: atDensity(14),
  /** The glyph: one tiny iso diamond per plot (rows of screen px, widest in the middle), stepped as on the ground. */
  dotKey: 'hud-area-glyph',
  diamond: { rows: [2, 6, 8, 6, 2], stepX: 5, stepY: 3 } as { rows: readonly number[]; stepX: number; stepY: number },
  /** A padlock on a locked shape's slot (screen px rects: shackle, then body). */
  lock: {
    key: 'hud-area-lock',
    width: 10,
    height: 12,
    rects: [
      [2, 0, 6, 2],
      [2, 0, 2, 6],
      [6, 0, 2, 6],
      [0, 5, 10, 7],
    ] as readonly (readonly [number, number, number, number])[],
  },
  /** The fan above the chip: one slot per shape, this far apart, this high over the chip's top. */
  fanStep: atDensity(17),
  fanLift: atDensity(12),
  fanPopMs: 140,
  /** A locked shape in the fan is a little faint, with a padlock and "Nível N" on paper above it (critic r1). */
  lockedAlpha: 0.8,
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
  dash: atDensity(2),
  /** A worked cell's inside, faint. */
  fillAlpha: 0.4,
  skippedAlpha: 0.55,
  /** Cells at most (the 3x3). */
  pool: 9,
} as const
