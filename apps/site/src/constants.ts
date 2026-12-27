/**
 * The landing site: where the game lives and how the page finds the pictures exported by `pnpm art:export` into
 * public/arte/ (1 image px = 1 art px at density 2). The page's own texts are in index.html; the biome texts come
 * from @ff2/shared, the same words the game's biome draw shows.
 */
import { GAME_PATH, type Biome } from '@ff2/shared'
import { versionedArt } from './versionedArt'

/** The game's address. Set VITE_GAME_URL when the game is served elsewhere. */
export const GAME_URL: string = import.meta.env.VITE_GAME_URL ?? GAME_PATH

/** Folder of the exported pictures; absolute, so the wiki (under /wiki/) finds the same pictures as the home page. */
const ART_DIR = '/arte'
const artUrl = (file: string): string => versionedArt(`${ART_DIR}/${file}`, __ART_VERSIONS__)
export const artFile = (id: string): string => artUrl(`${id}.png`)
export const biomeArtId = (biome: Biome): string => `bioma-${biome}`

/** Icon sheet copied from the game's export: its json tells where each icon sits. */
export const ICONS_INFO_FILE = artUrl('icones.json')

/** The game's atelier bitmap fonts the page draws text with. */
export const FONT = { hud: 'hud', label: 'rotulo', plank: 'botao' } as const
export const fontImage = (font: string): string => artUrl(`fontes/${font}.png`)
export const fontInfo = (font: string): string => artUrl(`fontes/${font}.json`)

/** The hen's sheet, copied from the game. */
export const HEN_IMAGE = artUrl('galinha.png')
export const HEN_INFO = artUrl('galinha.json')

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
  biomeList: '[role="tablist"]',
  biomePanel: '#bioma',
  compare: '.compare',
  hen: '#hen',
  bitmap: '[data-type]',
  screen: '#tela',
  scene: '#cena',
  logo: '#logo',
} as const

/** The comparison handle lets a finger start a vertical scroll before deciding to drag. */
export const DRAG_THRESHOLD = 7
export const TITLE_SCALE = 2
export const BIOME_FADE_MS = 300
export const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'

/** Which title scene shows: the game's upright title on phones, the wide panorama otherwise. */
export const LANDSCAPE_RATIO = 1.1
export interface TitleSceneSpec {
  width: number
  height: number
  /** The point of the picture that stays in view (the house), in image px. */
  focus: { x: number; y: number }
  /** Roof ridge in image px, kept below the title when cropping the scene. */
  roofY: number
  picture: string
  /** Looping sky strip under the hills, upright scene only. */
  sky?: { file: string; height: number }
  /** Pictures drawn over the sky, in order. */
  hills: readonly string[]
}
export const TITLE_SCENE: Record<'upright' | 'wide', TitleSceneSpec> = {
  upright: {
    width: 432,
    height: 800,
    focus: { x: 222, y: 380 },
    roofY: 229,
    picture: 'titulo-sitio',
    sky: { file: 'titulo-sitio_fundo_0_ceu', height: 150 },
    hills: ['titulo-sitio_fundo_1_morros-longe', 'titulo-sitio_fundo_2_morros'],
  },
  wide: {
    width: 960,
    height: 540,
    focus: { x: 440, y: 290 },
    roofY: 149,
    picture: 'site-panorama',
    hills: [],
  },
}
/** The scene may leave this much of a screen pixel row uncovered before it scales up one more whole step. */
export const SCENE_COVER_TOLERANCE = 0.15
/** Sky drift: one loop of the sky strip. */
export const SKY_LOOP_SECONDS = 140

/** Native title dimensions and room for padding, the wiki sign and a gap before the roof. */
export const LOGO = { width: 324, height: 136, maxScale: 2, widthShare: 0.9, heightShare: 0.17, signSpace: 118 }
/** Picture scale caps. */
export const DEFAULT_PICTURE_MAX_SCALE = 4

/** The home page's picture: the game's wide opening one (`pwa-amanhecer-largo`), in image px. */
export const HOME_PICTURE = { width: 1536, height: 640 } as const

/** The hen, in the home picture's px. */
export const HEN = {
  x: 786,
  y: 514,
  // The open grass between the crate, the tufts and the path.
  area: { x0: 768, x1: 804, y0: 502, y1: 526 },
  walkSpeed: 14,
  runSpeed: 74,
  startMs: 1700,
  pauseMs: { min: 1900, spread: 2200 },
  runY: { min: 504, spread: 20 },
  peckMs: 800,
  stepMaxMs: 75,
  frightMs: 860,
  frightRisePx: 14,
} as const
/** Hen sheet animation tags: <action>-<direction>. */
export const HEN_ACTION = { idle: 'idle', walk: 'walk', run: 'correr', peck: 'ciscar' } as const
