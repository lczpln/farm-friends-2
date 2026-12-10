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
  /** "Sortear" at the foot of the options paper. */
  smallButton: 'ui-botao-pequeno',
  roundButton: 'ui-bolha',
  banner: 'ui-faixa',
  optionsPanel: 'ui-painel',
  shortPanel: 'ui-painel-curto',
  dialogBox: 'ui-dialogo',
  deed: 'ui-escritura',
  textField: 'ui-campo',
  loadingBarFrame: 'ui-barra',
  /** The straw that fills the bar, cut to the progress. */
  loadingBarStraw: 'ui-barra-palha',
  biomeCardFrame: 'ui-cartao',
  biomeNote: 'ui-nota',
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

/** Every scene picture the entry screens load. */
export const ENTRY_SCENE_IDS: readonly string[] = [...Object.values(ENTRY_SCENE), ...Object.values(BIOME_SCENE)]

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
export const ATELIER_FONT = { hud: 'hud', label: 'rotulo', button: 'botao' } as const
export const FONTS_DIR = 'fontes/'
export const fontImageFile = (fontId: string) => `${FONTS_DIR}${fontId}.png`
export const fontInfoFile = (fontId: string) => `${FONTS_DIR}${fontId}.json`

/** The icon sheet (export `icones/icones.png`, 16 density-1 art px cells) and its table of ids. */
export const ICONS_IMAGE_FILE = 'icones/icones.png'
export const ICONS_INFO_FILE = 'icones/icones.json'
export const ICON_CELL_PX = atDensity(16)
