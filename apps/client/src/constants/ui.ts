/** Screen UI drawn over the world (art px of the game canvas, fixed to the camera). */

/** Atelier's label font (dark text for paper), as the pack-less files `pnpm art:export` copies. */
export const LABEL_FONT_KEY = 'fonte_rotulo'
export const LABEL_FONT_INFO_KEY = 'fonte_rotulo_info'
export const LABEL_FONT_URL = 'fontes/rotulo.png'
export const LABEL_FONT_INFO_URL = 'fontes/rotulo.json'

/** The "tool in hand" paper strip at the bottom, within thumb reach (interface doc, way 3). */
export const TOOL_STRIP = {
  height: 20,
  bottomMargin: 10,
  padding: 6,
  /** Space between the label and the "Pronto" button. */
  gap: 8,
  buttonPadding: 4,
  buttonHeight: 14,
} as const
/** The paper panel texture stretched (nine-slice) for paper UI. */
export const PAPER_PANEL_KEY = 'paper-panel'
export const PAPER_PANEL_SIZE = 12
export const PAPER_PANEL_CORNER = 4

/** Above the world and the bubbles. */
export const UI_DEPTH = 950_000

/** In-game text (pt-BR). */
export const TEXT = {
  toolInHand: 'Na mão:',
  done: 'Pronto',
} as const
