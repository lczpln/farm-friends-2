/**
 * The landing site: where the game lives and how main.ts finds the pictures exported by `pnpm art:export` into
 * public/arte/ (1 image px = 1 art px). The page's own texts are in index.html; the biome texts come from
 * @ff2/shared, the same words the game's biome draw shows.
 */
import { GAME_PATH, type Biome } from '@ff2/shared'

/** The game's address. Set VITE_GAME_URL when the game is served elsewhere. */
export const GAME_URL: string = import.meta.env.VITE_GAME_URL ?? GAME_PATH

/** Folder of the exported pictures. */
export const ART_DIR = 'arte'
export const artFile = (id: string): string => `${ART_DIR}/${id}.png`
export const biomeArtId = (biome: Biome): string => `bioma-${biome}`

/** Icon sheet copied from the game's export: its json says where each icon sits. */
export const ICONS_INFO_FILE = `${ART_DIR}/icones.json`

/** CSS custom properties set from code; style.css multiplies them by the pixel scale (--px). */
export const CSS_VAR = {
  artWidth: '--art-w',
  iconX: '--icon-x',
  iconY: '--icon-y',
  iconSheetWidth: '--icon-sheet-w',
  iconSheetHeight: '--icon-sheet-h',
} as const

/** Elements main.ts fills in. */
export const SELECTOR = {
  /** Pictures whose on-screen width is the art width times the pixel scale. */
  artPicture: 'img[data-arte]',
  /** Elements showing one icon of the sheet: data-icone="<id>". */
  icon: '[data-icone]',
  /** Links that open the game. */
  playLink: '[data-jogar]',
  /** The list the biome cards go into. */
  biomeList: '#biomas-lista',
  /** The <template> of one biome card. */
  biomeTemplate: '#bioma-cartao',
} as const

/** Parts of a biome card, by data-campo name. */
export const BIOME_CARD_FIELD = {
  picture: 'figura',
  name: 'nome',
  advantage: 'vantagem',
  drawback: 'desafio',
} as const
