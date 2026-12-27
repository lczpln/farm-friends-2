import { atDensity, type Biome } from '@ff2/shared'

/**
 * Atelier art the entry screens draw (title, login, character and farm creation). Each widget and backdrop is an
 * atelier screen scene exported as one picture, `cenas/<id>.png` (tools/entry-ui.ts writes the widget scenes):
 * panels are drawn at their exact size, never stretched. The texture key is the scene id.
 * Plain data, no Phaser: tools/export-art.ts reads it to copy these files into the client.
 */
export const ENTRY_SCENE = {
  /** The old one-line name board: no screen shows it now, they wear `titleSign`. */
  logo: 'logo',
  /** The opening picture of an upright phone. */
  sunrise: 'pwa-amanhecer',
  /** The same farm opened to both sides: tablets and desktops (SPLASH_WIDE_FROM_ASPECT). */
  wideSunrise: 'pwa-amanhecer-largo',
  titleSign: 'pwa-placa',
  titleBackdrop: 'titulo-sitio',
  abandonedFarm: 'sitio-abandonado',
  button: 'ui-botao',
  paperButton: 'ui-botao-papel',
  roundButton: 'ui-bolha',
  banner: 'ui-faixa',
  dialogBox: 'ui-dialogo',
  /** The clean paper of farm creation's sheets, no stain under what is read (EntrySheet). */
  sheetPaper: 'ui-folha',
  /** The deed's wax (#710): melted, pressed, and the hand stamp that presses it. */
  meltedWax: 'ui-cera',
  waxSeal: 'ui-lacre',
  waxStamp: 'ui-carimbo',
  textField: 'ui-campo',
  loadingBarFrame: 'ui-barra',
  /** The straw that fills the bar, cut to the progress. */
  loadingBarStraw: 'ui-barra-palha',
} as const

/**
 * The farm HUD's frames (critique 04, Lucas 2026-12-10), screen scenes like the entry widgets (tools/entry-ui.ts):
 * the Nível's wood medal, the energy bar's slot, the coins' paper pill, the clock's paper disc, and the tool chip with
 * its green "done" button.
 */
export const HUD_SCENE = {
  medal: 'hud-medalha',
  passageTrack: 'hud-passagem',
  passageFill: 'hud-passagem-azul',
  energyTrack: 'hud-energia',
  coinPill: 'hud-moedas',
  clock: 'hud-relogio',
  /** The can's chip (its drops in the middle) and the short chip of the other tools. */
  toolChip: 'hud-chip',
  toolChipShort: 'hud-chip-curto',
  /** The can's chip with the work area slot beside its drops (#401). */
  toolChipWide: 'hud-chip-largo',
  /** The hoe with its work area slot. */
  toolChipMedium: 'hud-chip-medio',
  doneButton: 'hud-ok',
  /** The bag sheet's folder tab (paper, stretched sideways only) and its round wood close button. */
  sheetTab: 'hud-aba',
  closeButton: 'hud-fechar',
  progress: 'hud-progresso',
  progressFill: 'hud-progresso-verde',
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
  /** The strip at the paper's foot: the item tapped on one line, its receipt and amount on the next (#350). */
  footer: 22,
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
/**
 * Tio Cedinho's carpentry sheet (#273): the bag sheet's wood and paper, wider, one row per repair (its icon; name over
 * its costs; the Consertar plank or its state at the right) and the bag's footer strip. Density-1 art px.
 */
export const CARPENTRY_SHEET_ART = {
  /** Wide enough for the longest costs line (465.000 réis, 100 wood, 180 stone, 12 h) beside the plank. */
  paperWidth: 156,
  /** Room for the name, the plank above the costs line, and air between rows (critic r2). */
  row: 24,
  /** Every repair at once (REPAIRS has eight). */
  rows: 8,
} as const
/** The carpentry sheet's paper, in density-1 art px. */
export function carpentryPaperSize(): { w: number; h: number } {
  const { padding, footer } = BAG_SHEET_ART
  const { paperWidth, row, rows } = CARPENTRY_SHEET_ART
  return { w: paperWidth, h: rows * row + padding * 2 + footer }
}
/** What a seed's "i" uncovers (Lucas 2026-12-26), one picture cut by constants/seedTear.ts. */
export const SEED_CARD_SCENE = 'hud-ficha-rasgo'
export const CARPENTRY_SCENE = { frame: 'hud-carpintaria', paper: 'hud-carpintaria-papel' } as const

export const bagFrameScene = (rows: number) => `hud-bolsa-${rows}`
export const bagPaperScene = (rows: number) => `hud-bolsa-papel-${rows}`

/**
 * The menu under the Nível medal (Lucas 2026-12-11): a wood frame with paper inside, like the bag sheet, hung from the
 * medal by a wood strap. On top the player's card ("Som + ficha do jogador": the name, the farm and an XP bar; the lit
 * HUD medal above says the Nível), a line, then a sound row (the speaker on a wood disc) over one row per volume (icon, word, a slot of
 * segments). Sizes in density-1 art px; tools/entry-ui.ts draws the scenes from them and the game lays the rows out
 * with them.
 */
export const MENU_SHEET_ART = {
  border: 3,
  padding: 5,
  /** The card: the name, the farm and the XP bar. */
  card: 42,
  /** The Amigos row under the card (#165): a wood disc with the friends icon, the word and the requests' count. */
  friendsRow: 22,
  xpBar: { h: 9 },
  /** Between the card and the sound, with a hairline in its middle. */
  dividerGap: 8,
  /** The sound row: the speaker's wood disc (the medal picture, 22 px). */
  soundRow: 22,
  /** Between the sound row and the volumes. */
  sectionGap: 6,
  volumeRow: 18,
  volumeRows: 3,
  volumeGap: 4,
  /** The volume row: its icon, the word ("Ambiente" is the longest), and the slot (a touch target: tall). */
  icon: 16,
  word: 46,
  gap: 4,
  track: { w: 56, h: 11 },
  /** The wood strap the sheet hangs from, under the medal. */
  strap: { w: 8, h: 24 },
} as const

/** The menu's paper, in density-1 art px. */
export function menuPaperSize(): { w: number; h: number } {
  const a = MENU_SHEET_ART
  const volumes = a.volumeRows * a.volumeRow + (a.volumeRows - 1) * a.volumeGap
  return {
    w: a.padding * 2 + a.icon + a.gap + a.word + a.gap + a.track.w,
    h: a.padding * 2 + a.card + a.sectionGap + a.friendsRow + a.dividerGap + a.soundRow + a.sectionGap + volumes,
  }
}

/** The card's XP bar: the paper's width inside its margins, in density-1 art px. */
export function menuXpBarSize(): { w: number; h: number } {
  const a = MENU_SHEET_ART
  return { w: menuPaperSize().w - a.padding * 2, h: a.xpBar.h }
}

export const MENU_SCENE = {
  frame: 'hud-menu',
  paper: 'hud-menu-papel',
  /** A volume's slot: dark wood, the segments painted in it. */
  volumeTrack: 'hud-volume',
  /** The card's XP slot (dark wood, the gold painted in it like the medal's ring). */
  xpTrack: 'hud-menu-xp',
  strap: 'hud-menu-alca',
} as const

/**
 * The weather panel (#306): dropped from the HUD clock like the menu from the medal, a wood frame with paper inside and
 * one line per weather instrument (its icon at the left, then label and value lines in the paper's face, 21 letters
 * wide). Sizes in density-1 art px; tools/entry-ui.ts draws the scenes from them and the game lays the lines out with
 * them.
 */
export const WEATHER_SHEET_ART = {
  border: 3,
  padding: 5,
  icon: 16,
  gap: 4,
  /** A text line of the paper's face (rotulo: 12 px per letter at density 2) and the letters a line holds. */
  line: 12,
  letters: 21,
  letterWidth: 6,
  /** An instrument's lines are at least as tall as its icon, plus a little air. */
  rowMin: 18,
  rowGap: 4,
  /** Text lines per instrument it has, top to bottom (thermometer, galo, barometer, rain gauge, hygrometer). */
  rowLines: [1, 1, 1, 2, 2],
} as const

/** One instrument's height on the paper, in density-1 art px. */
export function weatherRowHeight(lines: number): number {
  const a = WEATHER_SHEET_ART
  return Math.max(a.rowMin, lines * a.line + a.rowGap)
}

/**
 * How many of the panel's instruments read two lines: a locked one shows one line (critic r2), so the paper is drawn
 * once per count and fits what it holds.
 */
export const WEATHER_TWO_LINE_COUNTS = [0, 1, 2] as const

/** The weather panel's paper when `twoLines` of its rows read two lines, in density-1 art px. */
export function weatherPaperSize(twoLines: number): { w: number; h: number } {
  const a = WEATHER_SHEET_ART
  const rowCount = a.rowLines.length
  const rows = (rowCount - twoLines) * weatherRowHeight(1) + twoLines * weatherRowHeight(2)
  return {
    w: a.padding * 2 + a.icon + a.gap + a.letters * a.letterWidth,
    h: a.padding * 2 + rows + (rowCount - 1) * a.rowGap,
  }
}

export const weatherFrameScene = (twoLines: number) => `hud-tempo-${twoLines}`
export const weatherPaperScene = (twoLines: number) => `hud-tempo-papel-${twoLines}`

/**
 * The friends sheet (#165, Lucas 2026-12-16): the Nível menu slides to it from its Amigos row, and it is the same size:
 * every page of the menu is the menu's own wood and paper (CARPENTRY_SCENE, Lucas 2026-12-24). A top row with the back
 * arrow and the title, the name field and its Pedir plank, then a list window of lines (section headings and people)
 * that takes the rest of the paper and scrolls by drag. Sizes in density-1 art px.
 */
export const FRIENDS_SHEET_ART = {
  border: 3,
  padding: 5,
  /** The back arrow (a round wood button) and the title. */
  top: 16,
  topGap: 4,
  /** The name field: a dark slot as wide as the paper (a 16-letter name in the HUD face), the Pedir plank under it. */
  field: { h: 18 },
  askButton: { w: 52, h: 20 },
  askGap: 2,
  /** The day's gift meter over the list (#645). */
  quota: { gapAbove: 6, height: 16 },
  /** A line of the list: a section's heading, a request, a friend. */
  heading: 20,
  line: 18,
  friendLine: 27,
} as const

/** The friends sheet's list window: what the paper has left under the day's gift meter, in density-1 art px. */
export function friendsListHeight(): number {
  const a = FRIENDS_SHEET_ART
  const above = a.top + a.topGap + a.field.h + a.askGap + a.askButton.h + a.quota.gapAbove + a.quota.height
  return carpentryPaperSize().h - a.padding * 2 - above
}

/** The friends sheet's name slot and its Pedir button, in density-1 art px. */
export function friendsSheetSizes(): { field: { w: number; h: number }; askButton: { w: number; h: number } } {
  const a = FRIENDS_SHEET_ART
  return { field: { w: carpentryPaperSize().w - a.padding * 2, h: a.field.h }, askButton: a.askButton }
}

export const FRIENDS_SCENE = {
  field: 'hud-amigos-campo',
  askButton: 'hud-amigos-pedir',
} as const

/**
 * Notices on the parchment (critique 06): the "Aberta em outra aba" panel is a wood frame with paper inside,
 * like the menu (paper is what is read, wood frames it, the wood button acts); the toast is the same parchment cut to
 * the notice's size from one strip as big as the widest notice (a cut keeps the grain a stretch would smear). Sizes
 * in density-1 art px.
 */
export const NOTICE_ART = {
  border: 3,
  /** The panel's paper: its title on one line with equal margins (critic r1). */
  padding: 4,
  panel: { w: 172, h: 74 },
  /** The strip parchment notices are cut from (the toast, small tags): the column's width less its margins, tall
   * enough for a notice of several lines. */
  strip: { w: 172, h: 84 },
} as const

export const NOTICE_SCENE = {
  frame: 'hud-aviso',
  paper: 'hud-aviso-papel',
  strip: 'hud-aviso-tira',
} as const

/**
 * Danilo's note (critic 2026-12-11: a loose, folded paper, not a framed panel): its paper, with heavier creases, in
 * density-1 art px.
 */
export const DANILO_NOTE_ART = { w: 150, h: 92 } as const
export const DANILO_NOTE_SCENE = 'hud-bilhete' as const

/**
 * A letter from an NPC (#289, art #291): a loose, slightly yellowed sheet with one fold across it, a round frame at
 * the top left for the sender's head (cropped from their look in the game, like the farmer pin), and a round paper
 * seal at the bottom right that holds the icons of what the letter unlocks: one seal per icon count, 1 to 4 side by
 * side, so the icons never shrink. Sizes in density-1 art px.
 */
export const LETTER_ART = {
  paper: { w: 136, h: 160 },
  headFrame: { w: 28, h: 28 },
  /** The seal around one 16 px icon (density 1); each further icon widens it by an icon and a gap. */
  seal: { h: 26, firstW: 26, perIcon: 18 },
  maxSealIcons: 4,
} as const
export const LETTER_SCENE = {
  paper: 'hud-carta',
  headFrame: 'hud-carta-cabeca',
} as const
/** The seal's scene for a letter that unlocks `icons` things (1 to LETTER_ART.maxSealIcons). */
export const letterSealScene = (icons: number) => `hud-carta-selo-${icons}`
export const letterSealSize = (icons: number) => ({
  w: LETTER_ART.seal.firstW + (icons - 1) * LETTER_ART.seal.perIcon,
  h: LETTER_ART.seal.h,
})
export const LETTER_SEAL_COUNTS: readonly number[] = Array.from({ length: LETTER_ART.maxSealIcons }, (_, i) => i + 1)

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
/** Village props drawn as screen scenes (tools/entry-ui.ts). */
export const VILLAGE_SCENE = { closedPlank: 'vila-fechado' } as const
/** The trail's hanging biome sign (#337): the plank; its ornaments are icons `placa-<biome>`. */
export const TRAIL_SCENE = { biomeSign: 'hud-placa-bioma' } as const

/** A neighbour's wooden plaque over their gate (#639): the farm's plank, the owner's plate and the head's medallion. */
export const GATE_PLAQUE_SCENE = {
  farm: 'hud-porteira',
  owner: 'hud-porteira-dono',
  medallion: 'hud-porteira-retrato',
} as const
/** Their sizes in density-1 art px. The plank and the plate are as wide as the longest names, cut to each name. */
export const GATE_PLAQUE_ART = {
  farm: { w: 128, h: 17 },
  owner: { w: 96, h: 11 },
  medallion: { w: 24, h: 24 },
} as const

/** Tio Cedinho's little model of the house (#201): the board with today's bedroom, and each room that joins it. */
export const HOUSE_MODEL_SCENE = { bedroom: 'hud-maquete-quarto', kitchen: 'hud-maquete-cozinha' } as const
/** Their sizes in density-1 art px, and where in each picture the middle of the whole house stands: it joins them. */
export const HOUSE_MODEL_ART = {
  bedroom: { w: 110, h: 70, origin: { x: 55, y: 39 } },
  kitchen: { w: 64, h: 48, origin: { x: 14, y: 21.5 } },
} as const

export const SCREEN_SCENE_IDS: readonly string[] = [
  ...Object.values(VILLAGE_SCENE),
  ...Object.values(HOUSE_MODEL_SCENE),
  ...Object.values(TRAIL_SCENE),
  ...Object.values(GATE_PLAQUE_SCENE),
  ...Object.values(ENTRY_SCENE),
  ...Object.values(BIOME_SCENE),
  ...Object.values(HUD_SCENE),
  ...Object.values(MENU_SCENE),
  ...Object.values(FRIENDS_SCENE),
  ...WEATHER_TWO_LINE_COUNTS.flatMap((count) => [weatherFrameScene(count), weatherPaperScene(count)]),
  ...Object.values(NOTICE_SCENE),
  DANILO_NOTE_SCENE,
  ...Object.values(LETTER_SCENE),
  ...LETTER_SEAL_COUNTS.map(letterSealScene),
  ...BAG_ROW_COUNTS.flatMap((rows) => [bagFrameScene(rows), bagPaperScene(rows)]),
  ...Object.values(CARPENTRY_SCENE),
  SEED_CARD_SCENE,
]

/**
 * Backdrops the game draws itself from the scene's placements (LiveBackdrop: the clouds drift, grass and trees sway)
 * instead of the flat picture. `pnpm art:export` copies each one's info (`cenas/<id>.json`, atelier's placements and
 * background layers, plus each placement's `flip` from the scene) and the files it names that are not in the pieces
 * atlas (sky and hill layers, a flipped piece's picture) and every ground shadow (the scene's soft `@sombra` pictures).
 */
export const LIVE_BACKDROP_SCENES: readonly string[] = [ENTRY_SCENE.titleBackdrop, ENTRY_SCENE.abandonedFarm]
export const liveSceneInfoFile = (sceneId: string) => `${SCENES_DIR}${sceneId}.json`
export const liveSceneInfoKey = (sceneId: string) => `cena-viva_${sceneId}`
/** Files of the pieces atlas are named `pecas/<frame>.png` in a scene's info; the rest load under their own path. */
export const PIECES_FILE_PREFIX = 'pecas/'

/** What atelier's export says about a screen scene (`cenas/<id>.json`), the part LiveBackdrop reads. */
export interface LiveSceneInfo {
  art: [number, number]
  backgroundLayers: { name: string; kind: string; at: [number, number]; art: [number, number]; file: string }[]
  sprites: { file: string; shadow?: string; art: [number, number]; pivot: [number, number] }[]
  placements: { piece: string; variant: string | null; sprite: number; x: number; y: number; flip?: 'x' }[]
}

/** Atelier fonts (export `fontes/<id>.png` + `.json`): light letters on wood, dark letters on paper. */
export const ATELIER_FONT = {
  hud: 'hud',
  label: 'rotulo',
  button: 'botao',
  count: 'contagem',
  name: 'nome',
  plaque: 'placa',
  receipt: 'recibo',
  /** The school hand on the deed: a farm's name, and a signature or a name too long for the big hand. */
  deedName: 'escritura',
  signature: 'assinatura',
} as const
export const FONTS_DIR = 'fontes/'
export const fontImageFile = (fontId: string) => `${FONTS_DIR}${fontId}.png`
export const fontInfoFile = (fontId: string) => `${FONTS_DIR}${fontId}.json`

/** The icon sheet (export `icones/icones.png`, 16 density-1 art px cells) and its table of ids. */
export const ICONS_IMAGE_FILE = 'icones/icones.png'
export const ICONS_INFO_FILE = 'icones/icones.json'
export const ICON_CELL_PX = atDensity(16)
