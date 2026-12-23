/**
 * The wiki's own constants: page structure, layout numbers and the few figures that are not game data. Game numbers
 * never live here or anywhere else in apps/site: they come from @ff2/shared (wiki.test.ts fails on a numeric literal
 * outside this file).
 */

/** The Níveis the timeline shows (the range the pages cover). */
export const FIRST_LEVEL = 1
export const LAST_LEVEL = 60
/** Níveis shown together by the timeline's range buttons, and the first range shown. */
export const LEVEL_RANGE_SIZE = 20
export const LEVEL_RANGES = [
  { from: FIRST_LEVEL, to: LEVEL_RANGE_SIZE },
  { from: LEVEL_RANGE_SIZE + 1, to: LEVEL_RANGE_SIZE * 2 },
  { from: LEVEL_RANGE_SIZE * 2 + 1, to: LAST_LEVEL },
  { from: FIRST_LEVEL, to: LAST_LEVEL },
] as const
export const DEFAULT_LEVEL_RANGE = 0

/** Highest Nível searched when looking for where a rule starts (the energy soft cap). */
export const LEVEL_SEARCH_LIMIT = 1000

/** Number of levels listed in the continuous XP table, independent of the unlock timeline. */
export const XP_LAST_LEVEL = 100
export const GUIDE = {
  compact: '(max-width:879px)',
  backToTop: 550,
  sectionTop: 126,
  menuPadding: 12,
  center: 0.5,
  touchThreshold: 3,
} as const

/** Water drops shown for each need, by the crop's WaterNeed. */
export const WATER_DROPS = { low: 1, medium: 2, high: 3 } as const
export const MAX_WATER_DROPS = 3

/** Percent scale for shares drawn as bars and shown as "20%". */
export const PERCENT = 100

/** Decimals of multipliers. */
export const MULTIPLIER_DECIMALS = 2

/** The search box: results are counted once the person has typed at least this much. */
export const SEARCH_MIN_CHARS = 1
/** Typing waits this long before filtering, so a phone keyboard never stalls the page. */
export const SEARCH_DELAY_MS = 120

/** The title plank text uses the game's `botao` bitmap font at this whole scale (phones / wider screens). */
export const PLANK_FONT_SCALE = { narrow: 1, wide: 2 } as const
/** Width from which the section headings and the plank use the larger scale. */
export const WIDE_FROM_PX = 600

/** The index bar sticks to the top of the window from this width. */
export const STICKY_INDEX_FROM_PX = 900

/** Section ids, in page order (also the index chips' anchors). */
export const SECTION = {
  levels: 'niveis',
  crops: 'culturas',
  quality: 'estrelas',
  xp: 'xp',
  tools: 'ferramentas',
  repairs: 'carpintaria',
  decorations: 'decoracao',
  mine: 'mina',
  wilds: 'mato',
  fishing: 'pesca',
  animals: 'bichos',
  village: 'vila',
  theft: 'roubo',
  bag: 'bolsa',
} as const
export type SectionId = (typeof SECTION)[keyof typeof SECTION]

/** Page elements the code looks up. */
export const ID = {
  content: 'conteudo',
  index: 'indice',
  search: 'busca',
  query: 'q',
  clear: 'limpar',
  count: 'contagem',
  title: 'titulo-wiki',
} as const

/** On the page while the game shows it in its drawer (inGame.ts). */
export const IN_GAME_CLASS = 'no-jogo'

/** Marks used by the search: elements with `data-item` are filtered; `data-grupo` hides when it has none left. */
export const SEARCH_ATTR = { item: 'data-item', group: 'data-grupo', extra: 'data-busca' } as const
