import { atDensity, THEFT, THEFT_REFUSAL } from '@ff2/shared'
import { BUBBLE_PAPER_COLOURS } from './interaction'
import { MILK_MS } from './barn'
import { CHARACTER_CYCLE, type CharacterCycle } from './character'

/** Only the two low, empty-handed frames of plantar alternate. Never start a planting command. */
export const THEFT_CYCLE = { crop: CHARACTER_CYCLE.plant, milk: CHARACTER_CYCLE.milk } as const

/** The six equally timed milking poses repeat until the server resolves the attempt. */
export function milkTheftFrame(share: number) {
  return Math.floor((share * THEFT.takeMs) / (MILK_MS / 6)) % 6
}

/** Crouch once. Animate just the reach and pull until the room ends the theft. */
export function theftFrame(share: number): number {
  const elapsed = share * THEFT.takeMs
  if (elapsed < 65) return 0
  if (elapsed < 145) return 1
  if (elapsed < 245) return 2
  return 3 + (Math.floor((elapsed - 245) / 175) % 2)
}

export interface TheftGesture {
  readonly frame: number
  cycle: CharacterCycle
  x: number
  y: number
}

/**
 * Crop theft between friends (#191): a visiting friend's 'Pegar' on a ripe plot fills a framed bar over it while the
 * tense loop plays; the unit pops out and flies to the thief's Bolsa, or the owner taps the thief and the bar breaks.
 * Sizes at density 1 go through atDensity (world px).
 */

/** Dark wood and amber. */
export const THEFT_BAR = {
  splitGap: atDensity(2),
  gap: atDensity(2),
  crouchHeight: atDensity(21),
  fillMs: THEFT.takeMs,
  colours: {
    frame: 0xbb98a6,
    fillTop: 0xffed99,
    fillBottom: 0xff891f,
    flash: BUBBLE_PAPER_COLOURS.light,
    warn: 0xff7760,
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
  dogAlert: 'Au! Au! Au!',
  /** To the owner, who caught them. */
  caughtOwner: (name: string) => `Você pegou ${name}!`,
  /** Danilo's note line for a theft while the owner was away: the name, this, the crop's icon and its count. */
  noteVerb: 'levou',
} as const

/** Why not now, told to the thief (the 'Pegar' bubble only shows when it may, so these are races). */
export const THEFT_REFUSAL_TEXT: Readonly<Record<string, string>> = {
  [THEFT_REFUSAL.noMilk]: 'Ainda não tem leite',
  [THEFT_REFUSAL.emptyNest]: 'O ninho está vazio',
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
