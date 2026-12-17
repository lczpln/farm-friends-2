import { atDensity, THEFT, THEFT_REFUSAL } from '@ff2/shared'
import { BUBBLE_PAPER_COLOURS } from './interaction'
import { XP_RING_COLOURS } from './hud'

/**
 * Crop theft between friends (#191): a visiting friend's 'Pegar' on a ripe plot fills a paper bar over it while the
 * tense loop plays; the unit pops out and flies to the thief's Bolsa, or the owner taps the thief and the bar breaks.
 * Sizes at density 1 go through atDensity (world px).
 */

/** The paper bar over the plot: a paper strip with an ink rim and a gold fill, the crop's icon at its left. */
export const THEFT_BAR = {
  width: atDensity(34),
  height: atDensity(9),
  /** Ink rim and paper margin around the track, each this thick. */
  rim: atDensity(1),
  paper: atDensity(1),
  /** How high over the plot's centre the bar's middle floats (over a grown crop). */
  lift: atDensity(30),
  /** The crop's icon at the bar's left end, this scale of a 32 px icon. */
  iconScale: 0.75,
  iconGap: atDensity(2),
  fillMs: THEFT.takeMs,
  colours: {
    ink: BUBBLE_PAPER_COLOURS.outline,
    paper: BUBBLE_PAPER_COLOURS.paper,
    paperLight: BUBBLE_PAPER_COLOURS.light,
    track: BUBBLE_PAPER_COLOURS.fibre,
    fill: XP_RING_COLOURS.gold,
    fillLight: XP_RING_COLOURS.goldLight,
    fillDark: XP_RING_COLOURS.goldDark,
  },
} as const

/** How the bar comes and goes: springs up, pops when full, snaps in two when caught. */
export const THEFT_FEEL = {
  appearMs: 140,
  /** Full: it swells a little and fades. */
  doneScale: 1.15,
  doneMs: 180,
  /** Broken: the halves tip away from the middle, drop and fade. */
  breakTurn: 0.5,
  breakDrop: atDensity(10),
  breakMs: 320,
  /** Stopped (the thief walked off): it just fades. */
  fadeMs: 160,
  /** Caught: the crop that was coming out falls back onto the plant with a bounce. */
  dropBackRise: atDensity(14),
  dropBackMs: 420,
  /** Taken, on everyone else's screen: the crop flies to the thief's head and shrinks away. */
  toThiefMs: 420,
  thiefHeadAbove: atDensity(28),
} as const

/** The owner's tap catches a thief this close (tiles) to where they stand or to the plot they take from. */
export const CATCH_REACH_TILES = 1.2

/** The 'Pegar' bubble's icon: the sack. */
export const THEFT_ICON = 'saco'

/** A crop's name for a count (pt-BR): feijão -> feijões, rabanete -> rabanetes, as is for one. */
function plural(name: string, qty: number): string {
  if (qty === 1) return name
  if (name.endsWith('ão')) return `${name.slice(0, -2)}ões`
  return /[aeiou]$/.test(name) ? `${name}s` : `${name}es`
}

export const THEFT_TEXT = {
  /** To the thief, caught. */
  caughtThief: 'Pego no flagra!',
  /** To the owner, who caught them. */
  caughtOwner: (name: string) => `Você pegou ${name}!`,
  /** Danilo's note line for a theft while the owner was away. */
  noteLine: (name: string, qty: number, item: string) => `${name} levou ${qty} ${plural(item.toLowerCase(), qty)}`,
} as const

/** Why not now, told to the thief (the 'Pegar' bubble only shows when it may, so these are races). */
export const THEFT_REFUSAL_TEXT: Readonly<Record<string, string>> = {
  [THEFT_REFUSAL.notRipe]: 'Já não está madura',
  [THEFT_REFUSAL.nothingToSpare]: 'Não sobra nada para pegar',
  [THEFT_REFUSAL.newcomer]: 'Fazenda nova, deixa crescer',
  [THEFT_REFUSAL.victimLimit]: 'Já pegaram demais daqui hoje',
  [THEFT_REFUSAL.thiefLimit]: 'Chega de pegar por hoje',
  [THEFT_REFUSAL.busy]: 'Alguém já está pegando aí',
}
/** Any other refusal (out of reach). */
export const THEFT_REFUSAL_FALLBACK = 'Chegue mais perto'
