/**
 * The landing site: where the game lives and how the page finds the pictures exported by `pnpm art:export` into
 * public/arte/ (1 image px = 1 art px at density 2). The page's own texts are in index.html; the biome texts come
 * from @ff2/shared, the same words the game's biome draw shows. Every picture is drawn at a whole number of screen
 * px per image px.
 */
import { GAME_PATH, type Biome } from '@ff2/shared'

/** The game's address. Set VITE_GAME_URL when the game is served elsewhere. */
export const GAME_URL: string = import.meta.env.VITE_GAME_URL ?? GAME_PATH

/** Folder of the exported pictures; absolute, so the wiki (under /wiki/) finds the same pictures as the home page. */
export const ART_DIR = '/arte'
export const artFile = (id: string): string => `${ART_DIR}/${id}.png`
export const biomeArtId = (biome: Biome): string => `bioma-${biome}`

/** Icon sheet copied from the game's export: its json tells where each icon sits. */
export const ICONS_INFO_FILE = `${ART_DIR}/icones.json`

/** The game's atelier bitmap fonts the page draws text with. */
export const FONT = { hud: 'hud', label: 'rotulo', plank: 'botao' } as const
export const fontImage = (font: string): string => `${ART_DIR}/fontes/${font}.png`
export const fontInfo = (font: string): string => `${ART_DIR}/fontes/${font}.json`

/** The hen's sheet, copied from the game. */
export const HEN_IMAGE = `${ART_DIR}/galinha.png`
export const HEN_INFO = `${ART_DIR}/galinha.json`

/** CSS custom properties set from code. */
export const CSS_VAR = {
  iconX: '--icon-x',
  iconY: '--icon-y',
  iconSheetWidth: '--icon-sheet-w',
  iconSheetHeight: '--icon-sheet-h',
  sceneScale: '--k',
} as const

/** Elements main.ts fills in. */
export const SELECTOR = {
  /** Pictures drawn at the largest whole scale that fits their box (data-fit share, data-max cap). */
  artPicture: 'img[data-arte]',
  /** The boxes a picture must fit in. */
  pictureBox: '.papel, .secao, .convite',
  /** Elements showing one icon of the sheet: data-icone="<id>". */
  icon: '[data-icone]',
  /** Links that open the game. */
  playLink: '[data-jogar]',
  biomeList: '#biomas-lista',
  biomeTemplate: '#bioma-cartao',
  screen: '#tela',
  scene: '#cena',
  logo: '#logo',
  invite: '#convite',
  badge: '#selo',
  learnMore: '#saiba',
} as const

/** Parts of a biome card, by data-campo name. */
export const BIOME_CARD_FIELD = {
  picture: 'figura',
  name: 'nome',
  advantage: 'vantagem',
  drawback: 'desafio',
  speech: 'fala',
  speechText: 'fala-texto',
} as const

/** Which title scene shows: the game's upright title on phones, the wide panorama otherwise. */
export const LANDSCAPE_RATIO = 1.1
export interface TitleSceneSpec {
  width: number
  height: number
  /** The point of the picture that stays in view (the house), in image px. */
  focus: { x: number; y: number }
  picture: string
  /** Looping sky strip under the hills, upright scene only. */
  sky?: { file: string; height: number }
  /** Pictures drawn over the sky, in order. */
  hills: readonly string[]
  /** Where the hen may wander on the grass, in image px. */
  henArea: { x0: number; x1: number; y0: number; y1: number }
}
export const TITLE_SCENE: Record<'upright' | 'wide', TitleSceneSpec> = {
  upright: {
    width: 432,
    height: 800,
    focus: { x: 222, y: 380 },
    picture: 'titulo-sitio',
    sky: { file: 'titulo-sitio_fundo_0_ceu', height: 150 },
    hills: ['titulo-sitio_fundo_1_morros-longe', 'titulo-sitio_fundo_2_morros'],
    henArea: { x0: 150, x1: 300, y0: 560, y1: 640 },
  },
  wide: {
    width: 960,
    height: 540,
    focus: { x: 440, y: 290 },
    picture: 'site-panorama',
    hills: [],
    henArea: { x0: 650, x1: 760, y0: 340, y1: 410 },
  },
}
/** The scene may leave this much of a screen pixel row uncovered before it scales up one more whole step. */
export const SCENE_COVER_TOLERANCE = 0.15
/** Sky drift: one loop of the sky strip. */
export const SKY_LOOP_SECONDS = 140

/** Logo size in image px, the largest whole scale is capped. */
export const LOGO = { width: 232, height: 60, maxScale: 3, widthShare: 0.88, heightShare: 0.22, maxWidth: 900 }
/** How far above the invite panel the hen's feet may go, in image px. */
export const HEN_MARGIN_ABOVE_INVITE = 6
/** Picture scale caps. */
export const DEFAULT_PICTURE_MAX_SCALE = 4

/** The hen. */
export const HEN = {
  width: 49,
  height: 42,
  walkSpeed: 18,
  runSpeed: 70,
  restShare: 0.45,
  pauseMs: { min: 1200, spread: 1800 },
  arriveMs: { min: 600, spread: 1500 },
  stepMaxMs: 100,
  frightLine: 'Có!',
  frightMs: 900,
  frightRisePx: 10,
} as const
/** Hen sheet animation tags: <action>-<direction>. */
export const HEN_ACTION = { idle: 'idle', walk: 'walk', run: 'correr', peck: 'ciscar' } as const

/** The biome card's speech types out at this pace. */
export const SPEECH_LETTER_MS = 32
/** Icon sheet scale breakpoint: 32 px icons, doubled from this width. */
export const ICON_DOUBLE_FROM_PX = 600
