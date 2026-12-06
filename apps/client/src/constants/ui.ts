import { atDensity } from '@ff2/shared'
/** Screen UI drawn over the world (art px of the game canvas, fixed to the camera; sizes designed at density 1). */

/** Atelier's label font (dark text for paper), as the pack-less files `pnpm art:export` copies. */
export const LABEL_FONT_KEY = 'fonte_rotulo'
export const LABEL_FONT_INFO_KEY = 'fonte_rotulo_info'
export const LABEL_FONT_URL = 'fontes/rotulo.png'
export const LABEL_FONT_INFO_URL = 'fontes/rotulo.json'

/**
 * The art density atelier's pixel fonts are drawn at. They are still the density-1 fonts, so the game blows them up
 * by ART_DENSITY / FONT_DRAWN_DENSITY when it registers them; set this to 2 once the fonts are redrawn at 2x.
 */
export const FONT_DRAWN_DENSITY = 1
/** Texture key suffix of a font blown up to the art density. */
export const BLOWN_FONT_SUFFIX = '@densidade'

/** The "tool in hand" paper strip at the bottom, within thumb reach (interface doc, way 3). */
export const TOOL_STRIP = {
  height: atDensity(20),
  bottomMargin: atDensity(10),
  padding: atDensity(6),
  /** Space between the label and the "Pronto" button. */
  gap: atDensity(8),
  buttonPadding: atDensity(4),
  buttonHeight: atDensity(14),
} as const
/** The paper panel texture stretched (nine-slice) for paper UI. */
export const PAPER_PANEL_KEY = 'paper-panel'
export const PAPER_PANEL_SIZE = atDensity(12)
export const PAPER_PANEL_CORNER = atDensity(4)

/** Above the world and the bubbles. */
export const UI_DEPTH = 950_000

/** In-game text (pt-BR). */
export const TEXT = {
  toolInHand: 'Na mão:',
  done: 'Pronto',
} as const
