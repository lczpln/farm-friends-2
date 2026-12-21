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
  /**
   * The bar hangs just over the plant being taken (critic r2: over the thief's name chip it sat three cells from the
   * plant, so with several plants nobody could tell which one): this high over the plot's centre, clear of a ripe crop.
   */
  overPlant: atDensity(16),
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
    /** The rim's warning colour (the Pegar bubble's brick). */
    warn: 0xa8452e,
  },
  /** In the bar's last share the rim blinks brick, every `warnBlinkMs`: the owner has little time left to catch them. */
  warnFrom: 0.8,
  warnBlinkMs: 140,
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
  /** The snap: a paper flash over the bar for two frames and paper specks thrown out of the break. */
  flashMs: 70,
  specks: 6,
  speckSize: atDensity(2),
  speckReach: atDensity(12),
  speckMs: 260,
  /** Stopped (the thief walked off): it just fades. */
  fadeMs: 160,
  /** Caught: the crop that was coming out falls back onto the plant with a bounce. */
  dropBackRise: atDensity(14),
  dropBackMs: 420,
  /** Share of the drop when Bounce.easeOut first touches down (1/2.75 of the way is its first hit, ~0.36). */
  dropBackFirstTouch: 0.36,
  /** Taken, on everyone else's screen: the crop flies to the thief's head and shrinks away. */
  toThiefMs: 420,
  thiefHeadAbove: atDensity(28),
} as const

/** The 'Pegar' icon: a masked face. */
export const THEFT_ICON = 'mao-pegar'

export const THEFT_TEXT = {
  /** To the thief, caught. */
  caughtThief: 'Pego no flagra!',
  recovered: (qty: number, name: string) => 'Você recuperou ' + qty + 'x ' + name.toLowerCase() + '!',
  missed: 'Limite diário de roubos.',
  farmLimit: 'Esta horta atingiu o limite diário.',
  dogAlert: (name: string) => name + ' está tentando roubar sua horta!',
  attemptVerb: 'tentou',
  /** To the owner, who caught them. */
  caughtOwner: (name: string) => `Você pegou ${name}!`,
  /** Danilo's note line for a theft while the owner was away: the name, this, the crop's icon and its count. */
  noteVerb: 'levou',
} as const

/** Why not now, told to the thief (the 'Pegar' bubble only shows when it may, so these are races). */
export const THEFT_REFUSAL_TEXT: Readonly<Record<string, string>> = {
  [THEFT_REFUSAL.notRipe]: 'Já não está madura',
  [THEFT_REFUSAL.nothingToSpare]: 'Não sobra nada para pegar',
  [THEFT_REFUSAL.ownerLevel]: `O dono precisa chegar ao nível ${THEFT.minLevel}.`,
  [THEFT_REFUSAL.visitorLevel]: `Você precisa chegar ao nível ${THEFT.minLevel}.`,
  [THEFT_REFUSAL.victimLimit]: 'Já pegaram demais daqui hoje',
  [THEFT_REFUSAL.thiefLimit]: 'Chega de pegar por hoje',
  [THEFT_REFUSAL.busy]: 'Alguém já está pegando aí',
}
/** Any other refusal (out of reach). */
export const THEFT_REFUSAL_FALLBACK = 'Chegue mais perto'
