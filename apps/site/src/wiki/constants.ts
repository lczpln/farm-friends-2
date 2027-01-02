/**
 * The wiki's own constants: page structure, layout numbers and the few figures that are not game data. Game numbers
 * never live here or anywhere else in apps/site: they come from @ff2/shared (wiki.test.ts fails on a numeric literal
 * outside this file).
 */

/** The Níveis the timeline shows (the range the pages cover). */
export const FIRST_LEVEL = 1
export const LAST_LEVEL = 70
/** Níveis shown together by the timeline's range buttons, and the first range shown. */
export const LEVEL_RANGE_SIZE = 20
export const LEVEL_RANGES = [
  { from: FIRST_LEVEL, to: LEVEL_RANGE_SIZE },
  { from: LEVEL_RANGE_SIZE + 1, to: LEVEL_RANGE_SIZE * 2 },
  { from: LEVEL_RANGE_SIZE * 2 + 1, to: LEVEL_RANGE_SIZE * 3 },
  { from: LEVEL_RANGE_SIZE * 3 + 1, to: LAST_LEVEL },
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

/** The seed calculator: its Níveis, when a player may be back to harvest (minutes), and the seeds named after the best. */
export const SEED_PICKER = {
  levels: { first: FIRST_LEVEL, last: XP_LAST_LEVEL },
  /** What the thermometer may show (°C), and where the first step from an empty field goes. */
  degrees: { first: 0, last: 45, usual: 22 },
  backInMinutes: [15, 60, 120, 240],
  runnersUp: 2,
} as const

/** Water drops shown for each need, by the crop's WaterNeed. */
export const WATER_DROPS = { low: 1, medium: 2, high: 3 } as const
export const MAX_WATER_DROPS = 3

/** Percent scale for shares drawn as bars and shown as "20%". */
export const PERCENT = 100

/** Decimals of multipliers. */
export const MULTIPLIER_DECIMALS = 2
/** From here on Portuguese says "vezes"; under it, "vez" (1,5 vez). */
export const PLURAL_FROM = 2
/** The year the calendar's days are read in: a leap one, so February has all of its days. */
export const LEAP_YEAR = 2028

/** The search box: results are counted once the person has typed at least this much. */
export const SEARCH_MIN_CHARS = 1
/** Typing waits this long before filtering, so a phone keyboard never stalls the page. */
export const SEARCH_DELAY_MS = 120

/**
 * How much each kind of match is worth in the search: the word itself first, then a word that starts with it, the same
 * word in another form (plural, verb) and last a word that means the same.
 */
export const MATCH_WEIGHT = { exact: 10, form: 7, prefix: 6, synonym: 3 } as const
/** A word found in the subject's or the paragraph's title counts this share of one found in the text itself. */
export const TITLE_SHARE = 0.6
/** The name of a table's column says little about one row: it only helps along with another word ("vender pedra"). */
export const COLUMN_SHARE = 0.25
/** An entry named as what was asked counts up to this much more: the row "Tomate" before a recipe that takes one. */
export const NAME_BONUS = 0.9
/** "Quanto custa": an entry with a price counts this many times more. */
export const PRICE_BONUS = 2.6
/** An entry with the kind of answer a question asks for counts this many times more: an hour for "que horas". */
export const ANSWER_BONUS = 1.5
/** And a sentence this many times more than a table's row, for who asks how, where or why. */
export const SENTENCE_BONUS = 1.35
/**
 * What a question asks to do, named as the game's own button: "escolha Plantar" is how one plants. It counts this many
 * times more.
 */
export const ACTION_BONUS = 1.6
/** An entry whose own questions (searchAsks.ts) are what was asked counts up to this much more. */
export const ASK_BONUS = 3
/** A word of one of those questions counts this share of one in the text. */
export const ASK_SHARE = 0.8
/** The same words asked in another way ("onde pesco", "como pesco") fit this much. */
export const OTHER_QUESTION_SHARE = 0.6
/** A question is put in other words than its answer: entries down to this share of the best one are kept. */
export const WORTH_ANSWERING = 0.2
/** A question wants its answer, not everything that has the word: only this many show. */
export const QUESTION_ANSWERS = 10
/** An entry with less than this share of what was asked is only something alike, and the page says so. */
export const CLOSE_ENOUGH = 0.5
/** How hard an entry falls for each word asked that it does not have (the power of the share it answers). */
export const MISSING_WORD_LOSS = 2
/** The same for a question, which says more than what it is about. */
export const MISSING_WORD_LOSS_ASKED = 1.3
/** A word at the very end of an entry counts this much less than one that opens it. */
export const LATE_WORD_LOSS = 0.2
/** An entry that answers this much worse than the best one is left out: the best answers would drown in it. */
export const WORTH_SHOWING = 0.55
/** A subject whose own name answers the search counts this many times more, so it comes before one that only mentions the word. */
export const SECTION_NAME_BONUS = 2
/** The same for a question: there the subject's name says less than the answer itself. */
export const SECTION_NAME_BONUS_ASKED = 1.2
/** A word this short only matches itself or its start, never another form of it. */
export const SHORTEST_ROOT = 3
/** Typing mistakes forgiven, by word length. A shorter word must be right. */
export const TYPOS = [
  { from: 8, allowed: 2 },
  { from: 4, allowed: 1 },
] as const
/** Two letters typed in the wrong order count as one mistake. */
export const SWAPPED_LETTERS = 2

/** The title plank text uses the game's `botao` bitmap font at this whole scale (phones / wider screens). */
export const PLANK_FONT_SCALE = { narrow: 1, wide: 2 } as const
/** Width from which the section headings and the plank use the larger scale. */
export const WIDE_FROM_PX = 600

/** The index bar sticks to the top of the window from this width. */
export const STICKY_INDEX_FROM_PX = 900

/** Section ids, in page order (also the index chips' anchors). */
export const SECTION = {
  start: 'comeco',
  bag: 'bolsa',
  levels: 'niveis',
  xp: 'xp',
  crops: 'culturas',
  orchard: 'frutiferas',
  quality: 'estrelas',
  tools: 'ferramentas',
  farms: 'fazendas',
  weather: 'clima',
  wilds: 'mato',
  repairs: 'carpintaria',
  animals: 'bichos',
  cooking: 'cozinha',
  decorations: 'decoracao',
  fishing: 'pesca',
  mine: 'mina',
  horses: 'cavalos',
  village: 'vila',
  places: 'lugares',
  friends: 'amigos',
  theft: 'roubo',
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

/**
 * Marks used by the search: elements with `data-item` are filtered; `data-grupo` hides when it has none left. A table
 * marked `data-numeros` is only figures: its rows answer by their own Nível, never because the title has the word.
 */
export const SEARCH_ATTR = {
  item: 'data-item',
  group: 'data-grupo',
  extra: 'data-busca',
  figures: 'data-numeros',
} as const
