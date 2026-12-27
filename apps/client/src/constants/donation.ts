import { atDensity, type DonationAmount, type VillageGoalId } from '@ff2/shared'
import { LEVEL_UP } from './levelUp'
import { FEEL, PAPER_INK } from './ui'

/** The chapel's donation paper (#174): what it says. */
export const DONATION_TEXT = {
  goal: {
    capela: 'Restaurar a capela',
    torre: 'Erguer a torre do sino',
    coreto: 'Reformar o coreto',
  } satisfies Record<VillageGoalId, string>,
  allDone: 'A vila está restaurada!',
  /** The goal's count under its bar. */
  count: (given: string, needed: string) => `${given} / ${needed}`,
  given: (reis: string) => `Você já doou ${reis} réis`,
  missingReis: (shortBy: string) => `Faltam ${shortBy} réis`,
  thanks: 'Deus lhe pague!',
} as const

/** How the donation paper looks, in screen px designed at density 1 (doubled by atDensity). */
export const DONATION_LOOK = {
  /** The paper (the Nível menu's parchment, cut to this width; as tall as its rows). */
  width: atDensity(136),
  padding: atDensity(8),
  /** Rows: the goal, its bar, its count, the player's total, the buttons. */
  lineGap: atDensity(3),
  /** The goal's name in ink: the button face filled, the label face when that one is too wide. */
  ink: PAPER_INK,
  bar: { height: atDensity(5), border: atDensity(1) },
  /** Dark slot, gold fill, and a light line along the fill's top (the menu XP bar's look). */
  barColours: { track: 0x5e3f2b, fill: 0xe2b53c, shine: 0xf6dc86, edge: PAPER_INK },
  /** The player's total is secondary: fainter than the goal. */
  hintAlpha: 0.7,
  /** A wood plank per amount (the Pedir plank cut down), the coin on it. */
  button: { w: atDensity(36), h: atDensity(20) },
  /** Between the wood buttons, and between a button and its value under it. */
  buttonGap: atDensity(6),
  valueGap: atDensity(1),
  /** The paper stands this far above the box's top on the screen, kept below the HUD. */
  aboveBox: atDensity(8),
  /** The box's coin slot in its picture (picture px from the top left): where the coins drop in. */
  slotInPicture: { x: 18, y: 8 },
  /** A button the purse cannot pay shows this faint (a tap still says what is missing). */
  shortAlpha: 0.45,
  /** Draw order over the world (added to UI_DEPTH), under the toast. */
  depth: 20,
} as const

/** How a donation feels (#174): coins arc from the réis pill into the slot, then the box rattles. */
export const DONATION_FEEL = {
  /** Coins that fly for each amount (never more than FEEL.maxCoinsFlying). */
  coins: { 100: 2, 1_000: 4, 10_000: 6 } satisfies Record<DonationAmount, number>,
  /** The coins shrink as they go into the slot (the usual flight otherwise). */
  flight: { ms: FEEL.flyMs, arc: FEEL.flyArc, endScale: 0.5 },
  rattle: { px: atDensity(1), swings: 3, ms: 240 },
  /** A goal reached: the next goal's name and count swell from their middle, the name flashing gold. */
  /** A note in the player's total row swells this little once: it is nearly as wide as the paper. */
  noteSwell: 1.06,
  goalReached: { scale: 1.2, ms: 220, swells: 2, flash: DONATION_LOOK.barColours.fill },
} as const

/** The chapel's Golden Book (#175): what it says. Places and tiers are pictures (medals, a star), not words. */
export const GOLDEN_BOOK_TEXT = {
  title: 'Livro de Ouro',
  place: (place: number) => `${place}`,
  tier: (tier: number) => `${tier}`,
  empty: 'Nenhum nome escrito ainda',
  own: (place: number) => `Seu lugar: ${place}`,
  /** The reader's name is not written yet: what their own total still needs. */
  notYet: (reis: string) => `Faltam ${reis} réis`,
  /** On the donation paper (or a toast when it is closed) when a gift writes the name. */
  written: 'Seu nome está no Livro!',
} as const

export const GOLDEN_BOOK_ICON = 'livro-ouro'
export const GOLDEN_BOOK_BACK_ICON = 'seta-esquerda'
/** The first three places wear a medal (gold, silver, bronze); every tier shows as a star with its number. */
export const GOLDEN_BOOK_PLACE_ICONS = ['medalha-ouro', 'medalha-prata', 'medalha-bronze'] as const
export const GOLDEN_BOOK_TIER_ICON = 'estrela'

/** How the book's paper looks (screen px designed at density 1): it opens where the donation paper stood. */
export const GOLDEN_BOOK_LOOK = {
  /** The plank under the amounts that opens it: the book on wood, as wide as an amount's. */
  openButton: { w: atDensity(36), h: atDensity(20) },
  /**
   * A tier's digits sit this far below the star icon's middle: a five-point star's body (where the arms meet) lies
   * under its box's middle, and digits centred on the box poked over the top arm (Lucas 2026-12-17).
   */
  starDigitDrop: atDensity(1),
  /** The menu parchment warmed towards gold: a page of the book, not a notice. */
  pageTint: 0xffe6a6,
  /** A row: an icon's height (icons are 32 px), the place cell as wide as one. */
  rowHeight: atDensity(17),
  rowGap: atDensity(1),
  /** Rows reach closer to the page's edges than the paper's text, so a 15-letter name fits. */
  rowPadding: atDensity(5),
  cellGap: atDensity(3),
  /** The reader's row: a light band behind it. */
  ownBand: { colour: 0xfff4cf, alpha: 0.9, inset: atDensity(2) },
  /** Between the list and the reader's own line. */
  ownGap: atDensity(5),
  /** The back arrow sits on the paper's top left corner, this far in. */
  backInset: atDensity(3),
  titleGap: atDensity(4),
} as const

/** A new Golden Book tier (#175): the book pops up over the box like a level-up unlock, holds, then fades. */
export const GOLDEN_BOOK_FEEL = {
  pop: { liftPx: atDensity(22), scale: LEVEL_UP.unlockIconScale, ms: LEVEL_UP.unlockPopMs },
  holdMs: 900,
  fadeMs: 300,
  /** Draw order above the donation paper's (its buttons are +2). */
  overPaper: 3,
} as const

export const LANDMARKS = {
  capela: { frame: 'capela_restaurada', toast: 'A capela foi restaurada!' },
  torre: { frame: 'torre_restaurada', toast: 'A torre do sino foi restaurada!' },
  coreto: { frame: 'coreto_restaurado', toast: 'O coreto foi restaurado!' },
} as const satisfies Record<VillageGoalId, { frame: string; toast: string }>

/** The restored chapel's street lamp (CHAPEL_LAMP): it is on no map, so its shadow goes by an id no Tiled piece has. */
export const CHAPEL_LAMP_PIECE = { id: -1, frame: 'poste' } as const

export const RESTORATION = {
  bell: 'sino',
  jingle: 'jingle_conserto',
  glideMs: 1500,
  /** How far beside the landmark the view stops: the chapel's shows its street lamp too, on the narrowest phone. */
  viewShiftPx: { capela: atDensity(-27), torre: 0, coreto: 0 },
  coinWaitMs: 1200,
  appearMs: 280,
  /** Once the chapel stands, its street lamp rises, then its windows light up one by one (critic 2026-12-27). */
  lampAfterMs: 500,
  windowsAfterMs: 1100,
  windowStepMs: 350,
  sparkles: 10,
  sparkleMs: 640,
  sparkleIcon: 'estrela-selo',
} as const
