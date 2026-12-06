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

/** The top bar on the farm (information only, interface doc): energy, réis, Nível. */
export const HUD_BAR = {
  margin: 4,
  height: 20,
  padding: 4,
  /** Space between an icon and its value, and between groups. */
  iconGap: 2,
  groupGap: 8,
  iconSize: 16,
} as const

/** The bag (Bolsa): a button at the bottom right, a paper grid of item cells. */
export const BAG = {
  buttonSize: 24,
  margin: 6,
  columns: 5,
  cell: 22,
  padding: 6,
  titleHeight: 12,
  /** The count sits at the cell's lower right. */
  countInset: 1,
  /** Space between tab titles; tabs not shown are faded to this. */
  tabGap: 8,
  inactiveTabAlpha: 0.45,
} as const

/** The energy cost tag over the finger while painting: offset up and left so the finger does not hide it. */
export const ENERGY_TAG = {
  offsetX: -26,
  offsetY: -22,
  padding: 3,
  height: 18,
} as const

/** Energy under this shows the bar's warning sound once (sound map: energia_baixa). */
export const LOW_ENERGY = 15

export const HUD_TEXT = {
  level: 'Nível',
  bag: 'Bolsa',
  emptyBag: 'Bolsa vazia',
  /** The provisional seed tab of the bag, until the village shop (Lucas, 2026-12-06). */
  seeds: 'Sementes',
  /** The shipping box: what it pays at midnight. */
  shipping: 'Caixa',
  shippingEmpty: 'Nada a vender',
  inBox: 'Na caixa',
  /** After a sum in réis (the label font has no "$"). */
  reis: 'réis',
  /** Quality stars after an item's count. */
  star: '*',
} as const
