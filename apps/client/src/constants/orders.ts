import { atDensity } from '@ff2/shared'
import { formatReis } from '../ui/formatReis'
import { PAPER_BAD_INK, PAPER_GOOD_INK, PAPER_INK } from './ui'

/** The village order board (#194): what its tickets say. */
export const ORDERS_TEXT = {
  title: 'Encomendas',
  /** The title once every order of the day is delivered. */
  allDone: 'Tudo entregue!',
  deliver: 'Entregar',
  done: 'Feito',
  empty: 'Nenhuma encomenda hoje',
  /** Over each side of a ticket, in the capitals of the `nome` font: who asks (then who answers), what they pay. */
  asks: (npc: string) => `${npc} pede`.toLocaleUpperCase('pt-BR'),
  says: (npc: string) => npc.toLocaleUpperCase('pt-BR'),
  pays: 'PAGA',
  count: (held: number, asked: number) => `${held}/${asked}`,
  /** In the place of Entregar while the Bolsa is short. */
  missing: (qty: number) => (qty === 1 ? 'Falta 1' : `Faltam ${qty}`),
  /** Before the rare seed an order gives besides its pay (#196). */
  extra: '+',
  /** The Nível XP an order gives, on its stub (the `nome` font has no plus). */
  xp: (xp: number) => `${formatReis(xp)} XP`,
  /** The board's foot, before a clock and the time left, as in the theft notices (Lucas 2026-12-24). */
  resets: 'Reseta em',
} as const

const TICKET = { bodyWidth: atDensity(107), stubWidth: atDensity(47), height: atDensity(61) } as const

/** A picture of a red pin head, one letter per screen px. */
const PIN = {
  key: 'encomenda-alfinete',
  rows: [
    '...kkkkk....',
    '.kkrrrrrkk..',
    '.krwwrrrrk..',
    'krwwwrrrrrk.',
    'krwwrrrrrdk.',
    'krrrrrrrrdks',
    'krrrrrrrddks',
    'krrrrrrrddks',
    '.krrrrdddkss',
    '.kkddddkkks.',
    '...kkkkksss.',
    '....sssss...',
  ],
  colours: { k: 0x30140f, r: 0xd6402f, w: 0xffb39a, d: 0x9c2618, s: 0x9a7350 },
} as const

/**
 * How the board looks (Lucas 2026-12-24: what is asked and what is paid must never mix), in screen px designed at
 * density 1. A wood board under the HUD, one ticket per order: the light paper on the left is the ask, the golden stub
 * past the perforation is the pay. Wood is what frames or is touched, paper is what is read.
 */
export const ORDERS_LOOK = {
  /** Draw order over the world (added to UI_DEPTH), under the toast. A ticket being delivered lies over the others. */
  layer: { wood: 20, words: 21, ticket: 22, delivering: 23, flying: 25, close: 27 },
  /** How dark the world under the board gets. */
  dimAlpha: 0.4,
  board: {
    width: atDensity(162),
    corner: atDensity(5),
    /** Under the HUD. */
    top: atDensity(4),
    side: atDensity(4),
    /** The wood over the tickets (the title), between them, and under them (when the board turns). */
    head: atDensity(24),
    gap: atDensity(4.5),
    foot: atDensity(13),
    titleTop: atDensity(4),
    /** The wood with no order of the day on it. */
    emptyHeight: atDensity(20),
    /** The X rides the wood's top right corner, whole inside the screen. */
    close: { inset: atDensity(3), screenEdge: atDensity(8) },
  },
  /** The foot's clock, at half its picture so its pixels stay whole, this far from the words. */
  clock: { size: atDensity(8), gap: atDensity(3) },
  /** Where each ticket's two halves are cut from the parchment, so no two show the same grain. */
  cuts: [
    { body: { x: 4, y: 236 }, stub: { x: 214, y: 236 } },
    { body: { x: 60, y: 312 }, stub: { x: 4, y: 312 } },
    { body: { x: 30, y: 24 }, stub: { x: 214, y: 24 } },
  ],
  ticket: {
    ...TICKET,
    /** The perforation: half a hole on each side, `step` apart, and a notch at each end. */
    hole: { radius: atDensity(1.25), step: atDensity(5), first: atDensity(5.5), last: atDensity(3) },
    notch: atDensity(2.5),
    /** Clear px at each end of the outer corners' first rows. */
    corner: [5, 3, 2, 1, 1],
    outline: '#30140f',
    /** Multiplies the parchment's colours into the stub's gold. */
    stubTint: '#ffe6a6',
    shade: { x: atDensity(1), y: atDensity(2), colour: 0x30140f, alpha: 0.45 },
    /** A delivered ticket's paper and what stays written on it. */
    spent: { paper: 0xd9d5cf, inkAlpha: 0.55 },
  },
  head: { x: atDensity(12), y: atDensity(7) },
  asks: { x: atDensity(25), y: atDensity(5.5) },
  pin: { ...PIN, x: atDensity(95.5), y: atDensity(4) },
  slot: { key: 'encomenda-quadro', size: atDensity(22), x: atDensity(16), y: atDensity(30) },
  /** The item's name over its bar; the count right after the bar, "20/20" ending where Entregar does. */
  ask: {
    x: atDensity(28),
    nameY: atDensity(17),
    /** A name in the small capitals stands on the same foot. */
    longNameY: atDensity(19.5),
    /** Kept free between a name and the perforation. */
    nameGap: atDensity(4),
    barY: atDensity(36.5),
    countGap: atDensity(2),
    countY: atDensity(30),
  },
  /** Entregar, or what is missing: across the foot of the ask. */
  action: { width: atDensity(97), height: atDensity(16), y: atDensity(50.5) },
  /**
   * The NPC's thanks, where the ask was: low enough for a first capital's accent to clear their head, its two rows
   * close enough for the second to clear the stamp.
   */
  reply: { x: atDensity(7), y: atDensity(17.5), lineSpacing: atDensity(-2), width: atDensity(93) },
  /** The stub: its word, coin, amount, XP and, under them, the rare seed. Without a seed they stand lower. */
  pay: {
    x: atDensity(24),
    wordY: atDensity(2.5),
    coinY: atDensity(25),
    coinWithSeedY: atDensity(18.5),
    amountBelow: atDensity(5),
    xpBelow: atDensity(14.5),
    plus: { x: atDensity(-11.5), y: atDensity(47) },
    seed: { x: atDensity(4), y: atDensity(51.5) },
  },
  bar: { short: { top: 0xe08a3c, bottom: 0xc4682a }, ready: { top: 0x86b04e, bottom: 0x5f8f38 } },
  ink: { text: PAPER_INK, short: PAPER_BAD_INK, ready: PAPER_GOOD_INK },
  stamp: {
    key: 'encomenda-feito',
    colour: 0xb3412f,
    angle: -8,
    x: atDensity(54.5),
    y: atDensity(49),
    /** The word's room inside the double frame: round corners, a thick line and a thin one. */
    padX: atDensity(6),
    height: atDensity(19),
    lines: [
      { inset: 0, width: 3 },
      { inset: 5, width: 1 },
    ],
    /** Short scratches where the rubber left no ink. */
    worn: { count: 24, longest: 3, seed: 'encomenda-feito' },
  },
} as const

/** How the board feels. Lucas 2026-12-24: at rest nothing on it bounces or shines, so only an answer to a touch moves. */
export const ORDERS_FEEL = {
  /** The board springs up, then each ticket is slapped onto it. */
  open: { rise: atDensity(20), ms: 190, ticketFrom: atDensity(9), ticketMs: 150, firstTicketMs: 150, everyMs: 85 },
  /** Item icons that fly for an order, at most (one per unit below that): 20 lenha fly as 5, each with its thud. */
  maxItemsFlying: 5,
  /** An item lands: the slot squashes, the ticket gives under it. */
  thud: { scaleX: 1.18, scaleY: 0.84, ms: 45, give: atDensity(1), giveMs: 90 },
  /** The stamp waits a breath after the last item, falls from big, and the whole board takes the blow. */
  stamp: { afterItemsMs: 70, from: 2.1, ms: 140, fadeMs: 60, squash: 0.92, squashMs: 40, buzzMs: 18 },
  blow: { own: atDensity(2.5), others: atDensity(1), ms: 220 },
  hop: { stamp: { px: atDensity(4), times: 2 }, reply: { px: atDensity(3), times: 3 }, ms: 110 },
  /** The stub tears off along the holes once the stamp is read, then waits for its pay to leave. */
  tear: { afterStampMs: 100, x: atDensity(3.5), y: atDensity(-1.5), ms: 130 },
  coins: { afterTearMs: 80 },
  /** Once the last coin left, the XP lifts off the stub and flies to the Nível. */
  xp: { afterCoinsMs: 60, holdMs: 260 },
  /** The rare seed jumps out of the stub, then flies into the Bolsa. */
  seed: { popMs: 260, leaveMs: 430, scale: 1.45, lift: atDensity(3), ms: 130 },
  /** The empty stub turns and falls off the board; later when a seed had to leave it first. */
  drop: {
    ms: 440,
    withSeedMs: 520,
    fall: atDensity(48),
    angle: 16,
    fallMs: 460,
    fadeAfterMs: 220,
    fadeMs: 240,
    /** The delivered ticket's paper goes pale. */
    spendMs: 300,
  },
  reply: { ms: 620, withSeedMs: 760, clearMs: 160, startMs: 190 },
  /** Every order delivered: once the last thanks is read, the tickets close the empty column together. */
  gather: { afterReplyMs: 700, ms: 280 },
  specks: {
    size: { long: 4, short: 2 },
    reach: { from: atDensity(6), more: atDensity(8), sink: atDensity(4) },
    ms: { fly: 260, more: 160, fadeAfter: 220, fade: 160 },
    stamp: { count: 14, colours: [0xb3412f, 0x8c2f22], halfHeight: atDensity(7) },
    tear: { count: 16, colours: [0xfdd6b0, 0xf0c078, 0xc9a06a], halfWidth: atDensity(1.5) },
  },
  /** A tap on a ticket the Bolsa cannot fill: what is missing shakes and the count swells. */
  refusedShake: { px: atDensity(1.5), swings: 3, ms: 260 },
  shortPulse: { scaleX: 1.35, scaleY: 1.35, ms: 130 },
} as const

/** The delivery's own sounds: the stamp is its peak, a seal over a low knock on the wood; the thanks stays under them. */
export const ORDERS_SOUND = {
  stamp: { semitones: 0, gain: 1.9 },
  knock: { semitones: -5, gain: 1.7 },
  tear: { semitones: 2, gain: 1.7 },
  voiceGain: 0.4,
} as const

/** How often the foot's time left is read again (ms). */
export const ORDERS_CLOCK_MS = 1000
