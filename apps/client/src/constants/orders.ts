import { atDensity } from '@ff2/shared'
import { PAPER_INK } from './ui'

/** The village order board (#194): what its paper says. */
export const ORDERS_TEXT = {
  title: 'Encomendas',
  deliver: 'Entregar',
  done: 'Feito',
  empty: 'Nenhuma encomenda hoje',
  /** How many the Bolsa holds of what a card asks, then "/" and how many it asks: "12" + "/20". */
  have: (qty: number) => `${qty}`,
  of: (qty: number) => `/${qty}`,
  /** The NPC under their head: the last word of their name, as on the name chips ("Tia Lurdinha" -> "LURDINHA"). */
  npc: (name: string) => (name.split(' ').at(-1) ?? name).toLocaleUpperCase('pt-BR'),
  /** Before the rare seed an order gives besides its pay (#196). */
  extra: '+',
  /** Added to the NPC's line on delivery, naming the rare seed that went into the Bolsa (critic, #196). */
  extraLine: (seed: string) => `Leva também essa ${seed.toLowerCase()}.`,
} as const

/** How the order paper looks, in screen px designed at density 1 (doubled by atDensity). */
export const ORDERS_LOOK = {
  /** The Nível menu's parchment, as wide as its picture; as tall as its cards. */
  width: atDensity(136),
  padding: atDensity(5),
  ink: PAPER_INK,
  /** Between the title and the first card. */
  titleGap: atDensity(3),
  /**
   * One card per order. Left, the NPC's head with their name under it, in a column as wide as the longest name
   * (LURDINHA). Right, three rows: the item's icon and name; how many the Bolsa holds of how many are asked, and the
   * pay by a coin at the right; the Entregar plank (or the Feito stamp) at the right. Three cards fill the menu
   * parchment's whole height (CutPaper never grows past its picture). Its height, the space above and below its rows,
   * and the rule between cards.
   */
  card: atDensity(49),
  cardPad: atDensity(2),
  headColumn: atDensity(34),
  /** Between the head and the name under it. */
  nameGap: atDensity(2),
  rule: { width: atDensity(1), colour: 0xb39a6e, alpha: 0.6 },
  /** Between the head column, the icon and the words; between rows. */
  gap: atDensity(4),
  lineGap: atDensity(3),
  /** Under the item's icon, before how many are held. */
  countGap: atDensity(3),
  /** The label font's capitals stand this far below a text's top and are this tall: rows are laid by them. */
  capTop: atDensity(3),
  capHeight: atDensity(7),
  /** Between the "+" and the rare seed's icon (#196), at the right of the item's row. */
  extraGap: atDensity(3),
  /**
   * A white glint that winks on the rare seed's packet now and then, so it reads as rarer than the Bolsa's seeds
   * (critic, #196): one art px, this far in from the icon's top right corner.
   */
  glint: { size: atDensity(1), colour: 0xffffff, inset: atDensity(3), ms: 500, holdMs: 1800 },
  /** The pay's coin rides this far above the digits' middle, clear of the plank under it. */
  coinLift: atDensity(2),
  plank: { w: atDensity(49), h: atDensity(16) },
  /** The plank stands this far in from the right edge, clear of the paper's rim (critic r2). */
  plankInset: atDensity(2),
  /** How many the Bolsa holds turns this red while it is short of what is asked, this dark green once it is all there
   * (critic, #194: ready reads before the plank). */
  shortInk: 0xb3412f,
  readyInk: 0x3f6b2a,
  /** A card whose order the Bolsa cannot fill: its plank this faint from the start (a tap still shakes it). */
  shortAlpha: 0.45,
  /** The empty-day words are a hint, fainter than the cards. */
  hintAlpha: 0.8,
  /** The 'Feito' stamp where the plank was: red ink, tilted. */
  stamp: { colour: 0xb3412f, angle: -8, key: 'encomenda-feito' },
  /** A tap on a short card swells how many the Bolsa holds, then lets it settle. */
  shortPulse: { scale: 1.35, ms: 140 },
  /** The paper stands this far above the board's top on the screen, kept below the HUD. */
  aboveBoard: atDensity(4),
  /** Draw order over the world (added to UI_DEPTH), under the toast. */
  depth: 20,
} as const

/** How a delivery feels (#194): the items fly from the Bolsa to the card, the card stamps, the coins fly to the réis. */
export const ORDERS_FEEL = {
  /** Item icons that fly for an order, at most (one per unit below that): 20 lenha fly as 3, each with its tick. */
  maxItemsFlying: 3,
  /** The stamp lands from this scale over this long (issue #194). */
  stamp: { from: 1.6, ms: 170 },
  /** A plank pressed without enough in the Bolsa shakes sideways. */
  refusedShake: { px: atDensity(1), swings: 3, ms: 240 },
} as const
