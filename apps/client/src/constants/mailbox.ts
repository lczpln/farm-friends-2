import { atDensity, UNLOCK, type UnlockId } from '@ff2/shared'
import { BUBBLE_PAPER_COLOURS } from './interaction'
import { PAPER_INK } from './ui'

/**
 * The farm mailbox (#289, art #291): its flag is up while a letter is unread and an envelope balloon floats over it,
 * like the thirst drop over a dry crop. Sizes in world px (art px at density 2), times in ms.
 */
export const MAILBOX = {
  /** The piece's frames: flag down (every letter read) and flag up (a letter waits). */
  frames: { flagDown: 'caixa-correio', flagUp: 'caixa-correio_carta' },
  balloon: {
    icon: 'carta-balao',
    /** Where the balloon's tail ends in its 32 px icon cell (a share of its height). */
    iconBottom: 28 / 32,
    /** Its tail stands this far over the mailbox's top. */
    gap: atDensity(1),
    /** A gentle bob (#289, my default): up and down once every `bobMs`. */
    bob: atDensity(1),
    bobMs: 1600,
    /** Pops in with a small overshoot when the letters arrive. */
    inMs: 260,
    /** Read: it swells and is gone, and paper specks burst from it like a chosen bubble's. */
    popScale: 1.2,
    popMs: 180,
    /** A dark rim one art px wide around it, so it stands off the house's stone wall (critic, #289 r1). */
    outline: { width: atDensity(1), colour: PAPER_INK },
    /**
     * Drawn this far over the light map, like the action bubbles, so the night never dims it (critic, #289 r1). It is
     * a sign for the player, not a thing in the world.
     */
    overLightMap: 2,
  },
  /** Every `everyMs` the mailbox gives a small hop (#289, my default): squash, stretch, rest. */
  hop: { everyMs: 4000, squashY: 0.9, stretchY: 1.08, squashMs: 90, stretchMs: 110, settleMs: 100 },
} as const

/** Draw order of the letter sheet (added to UI_DEPTH): over the HUD and the bag, under the other-tab sheet. */
export const LETTER_DEPTH = { dim: 50, paper: 51 } as const

/**
 * A letter on the screen (#289): the paper slides up and unfolds (about 350 ms), the sender's head in the round frame
 * at the top left, the text in their words, their name as a signature, the seal with the unlocks' icons at the bottom
 * right. Sizes in art px at density 2.
 */
export const LETTER_LOOK = {
  ink: PAPER_INK,
  /** The paper's inner margin, and the gaps between its parts. */
  padding: atDensity(12),
  gap: atDensity(4),
  /**
   * The paper's fold (#291 art): a band this tall from the paper's middle down. Text lines keep `clear` off it, so the
   * fold falls between lines (critic, #289 r1).
   */
  fold: { band: atDensity(2), clear: atDensity(2) },
  /** The head's cut inside the frame's ring, and how far below the top of the head its middle sits. */
  headRadius: atDensity(10),
  headFocusBelowHead: atDensity(6),
  /** The frame's middle from the paper's top left. */
  headAt: { x: atDensity(26), y: atDensity(22) },
  /** The seal's middle from the paper's bottom right corner; icons stand in it this far apart. */
  sealFromCorner: { x: atDensity(30), y: atDensity(24) },
  sealIconStep: atDensity(18),
  /** The signature's right edge is left of the seal by this much. */
  signatureGap: atDensity(4),
  motion: {
    /** It rises this far into place while it unfolds from a flat strip. */
    riseFrom: atDensity(30),
    inMs: 350,
    outMs: 200,
    dimAlpha: 0.35,
  },
  /** "Cartas": rows of kept letters on the same paper, newest first; arrows page through the rest. */
  list: {
    /** Rows per page; the paper fits the rows shown, never fewer than `minRows` (critic, #289 r1). */
    rows: 4,
    minRows: 3,
    /** Each row is a light ink band, a tap target, this much shorter than the row so bands never touch. */
    rowShade: { alpha: 0.08, gap: atDensity(2) },
    rowHeight: atDensity(26),
    headRadius: atDensity(8),
    /** The list starts this far under the paper's top (under its title). */
    top: atDensity(36),
    /** An unread row wears a small red dot at its left. */
    unreadDot: { size: atDensity(3), colour: 0xc0473a },
    arrowIcons: { back: 'seta-esquerda', next: 'seta-direita' },
    /** The two lines of a row (sender and date, then the news) sit this far apart around its middle. */
    lineGap: atDensity(2),
  },
} as const

/**
 * The Bolsa disc's envelope pip while a letter is unread (#289): a small envelope on the disc's upper left rim, drawn in
 * art px (each `pixel` screen px wide) so it reads as part of the disc, not a loose scrap (critic, #289 r1).
 */
export const LETTER_PIP = {
  key: 'letter-pip',
  /** Its size in art px, and the screen px per art px. */
  width: 9,
  height: 7,
  pixel: atDensity(1),
  /** Its middle from the Bolsa button's middle (the green pip is at the upper right; this sits at the upper left). */
  offsetX: -atDensity(5),
  offsetY: -atDensity(5),
  colours: { paper: BUBBLE_PAPER_COLOURS.light, rim: BUBBLE_PAPER_COLOURS.outline, seal: 0xc0473a },
  bounce: { scale: 1.5, ms: 160 },
} as const

/** The seal icon of each unlock (#291 draws `desbloqueio-<id>`; the fence uses the existing `cerca` icon). */
export const UNLOCK_ICON: Readonly<Record<UnlockId, string>> = {
  [UNLOCK.mina]: 'desbloqueio-mina',
  [UNLOCK.ponte]: 'desbloqueio-ponte',
  [UNLOCK.estufa]: 'desbloqueio-estufa',
  [UNLOCK.bica]: 'desbloqueio-bica',
  [UNLOCK.galinheiro]: 'desbloqueio-galinheiro',
  [UNLOCK.silo]: 'desbloqueio-silo',
  [UNLOCK.bancada]: 'desbloqueio-bancada',
  [UNLOCK.celeiro]: 'desbloqueio-celeiro',
  [UNLOCK.cerca]: 'cerca',
}

/**
 * What a letter says (pt-BR). Provisional until #290 writes each NPC's own words for each unlock: a greeting, one
 * piece of news per unlock joined in one sentence, and a sign-off; the NPC's name signs it.
 */
export const LETTER_TEXT = {
  greeting: 'Oi, {nome}!',
  /** When the player's name is not known yet. */
  greetingNoName: 'Oi!',
  news: 'Tenho novidade: {lista}.',
  signOff: 'Passa lá na vila que eu te conto tudo!',
  /** The list's last join ("a, b e c"). */
  and: ' e ',
  /** "Cartas" sheet title, and the line of a letter with nothing on its seal. */
  listTitle: 'Cartas',
  plainLine: 'Uma carta pra você.',
  /** "Cartas" with nothing kept yet. */
  empty: 'Nenhuma carta ainda.',
} as const

/** One piece of news per unlock, for `LETTER_TEXT.news` (provisional, #290). */
export const UNLOCK_NEWS: Readonly<Record<UnlockId, string>> = {
  [UNLOCK.mina]: 'a Lavra abriu',
  [UNLOCK.ponte]: 'já dá pra consertar a ponte',
  [UNLOCK.estufa]: 'já dá pra consertar a estufa',
  [UNLOCK.bica]: 'já dá pra consertar a bica',
  [UNLOCK.galinheiro]: 'já dá pra construir o galinheiro',
  [UNLOCK.silo]: 'já dá pra construir o silo',
  [UNLOCK.bancada]: 'já dá pra fazer a bancada',
  [UNLOCK.celeiro]: 'já dá pra construir o celeiro',
  [UNLOCK.cerca]: 'já dá pra consertar a cerca',
}
