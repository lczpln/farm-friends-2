import { atDensity, type Biome } from '@ff2/shared'

/**
 * Atelier art the entry screens draw (title, login, character and farm creation). Each widget and backdrop is an
 * atelier screen scene exported as one picture, `cenas/<id>.png` (tools/entry-ui.ts writes the widget scenes):
 * panels are drawn at their exact size, never stretched. The texture key is the scene id.
 * Plain data, no Phaser: tools/export-art.ts reads it to copy these files into the client.
 */
export const ENTRY_SCENE = {
  logo: 'logo',
  titleBackdrop: 'titulo-sitio',
  abandonedFarm: 'sitio-abandonado',
  button: 'ui-botao',
  /** The note's width: the big "Começar" that ends farm creation. */
  wideButton: 'ui-botao-largo',
  paperButton: 'ui-botao-papel',
  roundButton: 'ui-bolha',
  banner: 'ui-faixa',
  optionsPanel: 'ui-painel',
  dialogBox: 'ui-dialogo',
  deed: 'ui-escritura',
  textField: 'ui-campo',
  loadingBarFrame: 'ui-barra',
  /** The straw that fills the bar, cut to the progress. */
  loadingBarStraw: 'ui-barra-palha',
  biomeCardFrame: 'ui-cartao',
  biomeNote: 'ui-nota',
} as const

/**
 * The farm HUD's frames (critique 04, Lucas 2026-12-10), screen scenes like the entry widgets (tools/entry-ui.ts):
 * the Nível's wood medal, the energy bar's slot, the coins' paper pill, the clock's paper disc, and the tool chip with
 * its green "done" button.
 */
export const HUD_SCENE = {
  medal: 'hud-medalha',
  energyTrack: 'hud-energia',
  coinPill: 'hud-moedas',
  clock: 'hud-relogio',
  /** The can's chip (its drops in the middle) and the short chip of the other tools. */
  toolChip: 'hud-chip',
  toolChipShort: 'hud-chip-curto',
  doneButton: 'hud-ok',
  /** The bag sheet's folder tab (paper, stretched sideways only) and its round wood close button. */
  sheetTab: 'hud-aba',
  closeButton: 'hud-fechar',
} as const

/**
 * The bag sheet (critique 04, Bolsa): a wood frame with paper inside, drawn once per row count so the planks and the
 * paper keep their grain. Sizes in density-1 art px; tools/entry-ui.ts draws the scenes from them and the game lays
 * the grid inside with the same numbers.
 */
export const BAG_SHEET_ART = {
  /** A 32 px icon in a 44 px slot (critique 04 r4: a bigger slot leaves the item looking loose). */
  cell: 24,
  columns: 5,
  /** The sheet is never shorter than this, so the empty slots show how much it holds. */
  minRows: 3,
  maxRows: 6,
  /** The wood around the paper. */
  border: 3,
  /** Paper margin around the grid (the bottom one is under the footer strip). */
  padding: 5,
  /** The strip at the paper's foot that names the item tapped. */
  footer: 14,
} as const
const BAG_ROW_COUNTS = Array.from(
  { length: BAG_SHEET_ART.maxRows - BAG_SHEET_ART.minRows + 1 },
  (_, i) => BAG_SHEET_ART.minRows + i,
)
/** The paper inside the sheet for this many rows, in density-1 art px. */
export function bagPaperSize(rows: number): { w: number; h: number } {
  const { cell, columns, padding, footer } = BAG_SHEET_ART
  return { w: columns * cell + padding * 2, h: rows * cell + padding * 2 + footer }
}
export const bagFrameScene = (rows: number) => `hud-bolsa-${rows}`
export const bagPaperScene = (rows: number) => `hud-bolsa-papel-${rows}`

/**
 * The menu under the Nível medal (Lucas 2026-12-11): a wood frame with paper inside, like the bag sheet, that drops
 * from the medal. On top the player's card (name, farm, Nível and XP: "Som + ficha do jogador"), a line, then a sound
 * row (the speaker on a wood disc) over one row per volume (icon, word, a slot of segments).
 * Sizes in density-1 art px; tools/entry-ui.ts draws the scenes from them and the game lays the rows out with them.
 */
export const MENU_SHEET_ART = {
  border: 3,
  padding: 6,
  /** The player's card: three lines of the paper's font (12 px each), a little apart. */
  cardLine: 12,
  cardLines: 3,
  cardGap: 2,
  /** Between the card and the sound, with a hairline in its middle. */
  dividerGap: 8,
  /** The sound row: the speaker's wood disc (the medal picture, 22 px). */
  soundRow: 22,
  /** Between the sound row and the volumes. */
  sectionGap: 6,
  volumeRow: 16,
  volumeRows: 3,
  volumeGap: 5,
  /** The volume row: its icon, the word ("Ambiente" is the longest), and the slot. */
  icon: 16,
  word: 46,
  gap: 4,
  track: { w: 70, h: 9 },
} as const

/** The menu's paper, in density-1 art px. */
export function menuPaperSize(): { w: number; h: number } {
  const a = MENU_SHEET_ART
  const volumes = a.volumeRows * a.volumeRow + (a.volumeRows - 1) * a.volumeGap
  return {
    w: a.padding * 2 + a.icon + a.gap + a.word + a.gap + a.track.w,
    h: a.padding * 2 + menuCardHeight() + a.dividerGap + a.soundRow + a.sectionGap + volumes,
  }
}

/** The player's card at the menu's top, in density-1 art px. */
export function menuCardHeight(): number {
  const a = MENU_SHEET_ART
  return a.cardLines * a.cardLine + (a.cardLines - 1) * a.cardGap
}

export const MENU_SCENE = {
  frame: 'hud-menu',
  paper: 'hud-menu-papel',
  /** A volume's slot: dark wood, the segments painted in it. */
  volumeTrack: 'hud-volume',
} as const

/** The picture of each biome on its reveal card. */
export const BIOME_SCENE: Record<Biome, string> = {
  rio: 'bioma-rio',
  mata: 'bioma-mata',
  serra: 'bioma-serra',
  campo: 'bioma-campo',
}

export const SCENES_DIR = 'cenas/'
export const sceneFile = (sceneId: string) => `${SCENES_DIR}${sceneId}.png`

/** Every scene picture the game loads at boot: the entry screens' and the HUD's. */
export const SCREEN_SCENE_IDS: readonly string[] = [
  ...Object.values(ENTRY_SCENE),
  ...Object.values(BIOME_SCENE),
  ...Object.values(HUD_SCENE),
  ...Object.values(MENU_SCENE),
  ...BAG_ROW_COUNTS.flatMap((rows) => [bagFrameScene(rows), bagPaperScene(rows)]),
]

/** Atelier fonts (export `fontes/<id>.png` + `.json`): light letters on wood, dark letters on paper. */
export const ATELIER_FONT = { hud: 'hud', label: 'rotulo', button: 'botao', count: 'contagem' } as const
export const FONTS_DIR = 'fontes/'
export const fontImageFile = (fontId: string) => `${FONTS_DIR}${fontId}.png`
export const fontInfoFile = (fontId: string) => `${FONTS_DIR}${fontId}.json`

/** The icon sheet (export `icones/icones.png`, 16 density-1 art px cells) and its table of ids. */
export const ICONS_IMAGE_FILE = 'icones/icones.png'
export const ICONS_INFO_FILE = 'icones/icones.json'
export const ICON_CELL_PX = atDensity(16)
