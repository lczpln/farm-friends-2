import { LEVEL_PIP } from './ui'
import { atDensity, THEFT, THEFT_REFUSAL } from '@ff2/shared'
import { BUBBLE_PAPER_COLOURS } from './interaction'
import { MILK_MS } from './barn'
import { CHARACTER_CYCLE, type CharacterCycle } from './character'

/** Only the two low, empty-handed frames of plantar alternate. Never start a planting command. */
export const THEFT_CYCLE = { crop: CHARACTER_CYCLE.plant, milk: CHARACTER_CYCLE.milk } as const

/** The six equally timed milking poses repeat until the server resolves the attempt. */
export function milkTheftFrame(share: number, takeMs: number) {
  return Math.floor((share * takeMs) / (MILK_MS / 6)) % 6
}

/** Crouch once. Animate just the reach and pull until the room ends the theft. */
export function theftFrame(share: number, takeMs: number): number {
  const elapsed = share * takeMs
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

/** The mask over a thief (px of the screen): how high over their feet its middle floats, at least, and its half. */
export const THEFT_MASK = { height: atDensity(52), half: atDensity(8) } as const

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

/** Breaking a theft off: a step this long, straight back or turned this far to where there is room for it. */
export const THEFT_STEP_BACK = {
  tiles: 0.35,
  turns: [0, 0.25, -0.25, 0.5, -0.5, 0.75, -0.75, 1].map((halfTurns) => halfTurns * Math.PI),
} as const

/** The 'Pegar' icon: a masked face. */
export const THEFT_ICON = 'mao-pegar'

export const THEFT_TEXT = {
  /** To the thief, caught. */
  caughtThief: 'Pego no flagra!',
  /** Trying again where they were caught today (Lucas 2026-12-23). */
  caughtBefore: 'Te pegaram no flagra!',
  /** The line under a refusal that lasts until midnight. */
  comeBack: (wait: string) => `Volte em ${wait}`,
  recovered: (qty: number, name: string) => 'Você recuperou ' + qty + 'x ' + name.toLowerCase() + '!',
  thiefLimit: 'Seu limite de roubos de hoje acabou',
  farmThiefLimit: `Você já roubou ${THEFT.perThiefFarmDay} vezes nesta fazenda hoje`,
  victimLimit: 'Já roubaram o limite de hoje nesta fazenda',
  dogAlert: 'Au! Au! Au!',
  /** A tap on the hand on a friend's line, when there is something left to take there. */
  stillLeft: (left: number) => (left === 1 ? 'Ainda dá pra pegar 1 vez aqui' : `Ainda dá pra pegar ${left} vezes aqui`),
  /** Told to take one more than that: the most this visitor gets here today, what they took already counted. */
  mostToday: (most: number) => `Hoje só dá pra pegar ${most} aqui`,
  /** The panel the thief disc opens. */
  panelTitle: 'Roubos de hoje',
  /** Its rows: what the player lost and took at home, and what counts on a friend's farm. */
  takenFromYou: 'Roubaram de você',
  youTook: 'Você roubou hoje',
  yourHere: 'Você roubou aqui',
  everyoneHere: 'Já roubaram daqui',
  yourDay: 'Seu total hoje',
  /** Its footer: when the counts start over, or what a full one means (Lucas 2026-12-23), broken to fit the paper. */
  footer: {
    startsOver: 'Recomeça à meia-noite',
    protected: 'Protegida até a meia-noite',
    farmFull: 'Ninguém rouba\nmais aqui hoje',
    hereFull: 'Você já roubou\no máximo aqui',
    dayFull: 'Chega de roubo por hoje!',
  },
  /** To the owner, who caught them. */
  caughtOwner: (name: string) => `Você pegou ${name}!`,
  /** Danilo's note line for a theft while the owner was away: the name, this, the crop's icon and its count. */
  noteVerb: 'levou',
  /** Under the lines that fit, how many more there are (Lucas 2026-12-26). */
  noteMore: (count: number) => `e mais ${count}`,
} as const

/** Why not now, told to the thief (the 'Pegar' bubble only shows when it may, so these are races). */
export const THEFT_REFUSAL_TEXT: Readonly<Record<string, string>> = {
  [THEFT_REFUSAL.noMilk]: 'Ainda não tem leite',
  [THEFT_REFUSAL.emptyNest]: 'O ninho está vazio',
  [THEFT_REFUSAL.notRipe]: 'Já não está madura',
  [THEFT_REFUSAL.nothingToSpare]: 'Não sobra nada para pegar',
  [THEFT_REFUSAL.ownerLevel]: `O dono precisa chegar ao nível ${THEFT.minLevel}.`,
  [THEFT_REFUSAL.visitorLevel]: `Você precisa chegar ao nível ${THEFT.minLevel}.`,
  [THEFT_REFUSAL.victimLimit]: THEFT_TEXT.victimLimit,
  [THEFT_REFUSAL.thiefLimit]: THEFT_TEXT.thiefLimit,
  [THEFT_REFUSAL.farmLimit]: THEFT_TEXT.farmThiefLimit,
  [THEFT_REFUSAL.busy]: 'Alguém já está pegando aí',
  [THEFT_REFUSAL.caught]: THEFT_TEXT.caughtBefore,
}
/** Any other refusal (out of reach). */
export const THEFT_REFUSAL_FALLBACK = 'Chegue mais perto'

/**
 * The thief disc (#651): a paper disc smaller than the clock's, under the energy bar beside the medal, in the clock's
 * tones. A finger gets more than the picture: `touch` px a side from the disc's upper left, down over its pip.
 */
export const THEFT_DISC = {
  key: 'disco-ladrao',
  size: atDensity(16),
  rimWidth: 1,
  colours: { fill: 0xfdd6b0, light: 0xffe2c7, rim: 0x30140f },
  bounce: { scale: 2, ms: 260 },
  gapLeft: atDensity(2),
  gapAbove: atDensity(1),
  touch: atDensity(23),
} as const

/** The day's thefts on the thief disc (#651): the Nível pip's look, at the disc's lower right, clear of the eyes. */
export const THEFT_PIP = {
  ...LEVEL_PIP,
  offsetX: atDensity(8),
  offsetY: atDensity(6),
  besideMeal: { offsetX: atDensity(5), offsetY: atDensity(8) },
} as const

/** The thief on a friend's line: the HUD's face with no disc, its pip close (the line has no room under it), and a finger's room around both. */
export const THEFT_BADGE = {
  pip: { ...LEVEL_PIP, offsetX: atDensity(6), offsetY: atDensity(3) },
  touch: { width: atDensity(17), height: atDensity(20) },
} as const

/** A full count: the visitor may take nothing more here, or the player's own farm can lose nothing more today. */
export const THEFT_LIMIT = { blocked: 'blocked', safe: 'safe' } as const
export type TheftLimit = (typeof THEFT_LIMIT)[keyof typeof THEFT_LIMIT]

/** A closed padlock, one char per screen px. */
const PADLOCK = {
  rows: ['..xxxx..', '.xx..xx.', '.xx..xx.', 'xxxxxxxx', 'xxx..xxx', 'xxx..xxx', 'xxxxxxxx', 'xxxxxxxx'],
  colour: 0xfff4dc,
} as const

/**
 * The padlock that takes the count's place at a limit (Lucas 2026-12-23: "ja fique claro que chegou no limite"): red
 * where the player is stopped, green where it guards their own farm.
 */
export const THEFT_LIMIT_PIP = {
  blocked: {
    ...LEVEL_PIP,
    key: 'roubo-bloqueado',
    colours: { fill: 0xd8453a, light: 0xff9a7c, rim: 0x5a1410 },
    glyph: PADLOCK,
    bounce: { scale: 3, ms: 320 },
  },
  safe: {
    ...LEVEL_PIP,
    key: 'roubo-protegido',
    colours: { fill: 0x5c9a3a, light: 0xa9d873, rim: 0x234a18 },
    glyph: PADLOCK,
    bounce: { scale: 3, ms: 320 },
  },
} as const

/**
 * The padlock on a friend's line: the count's own wood without its gold ring. A list may show thirty, and that many
 * red ones read as alerts (critic).
 */
export const THEFT_BADGE_LOCK = {
  ...LEVEL_PIP,
  key: 'roubo-sem-vaga',
  colours: { ...LEVEL_PIP.colours, rim: 0x30140f },
  glyph: PADLOCK,
} as const

/** At a limit the thief fades behind the padlock; a try past it jolts the disc. */
export const THEFT_LIMIT_FEEL = {
  iconAlpha: 0.45,
  fadeMs: 250,
  shake: { px: atDensity(2), swings: 3, ms: 300 },
} as const

/** The theft panel's lines (it hangs on the weather panel's frame). */
export const THEFT_PANEL = {
  maxRows: 3,
  row: atDensity(18),
  gap: atDensity(4),
  quietAlpha: 0.6,
  /** A full line's words and count, in its padlock's colour, dark enough to read on the paper. */
  limitInk: { blocked: 0xb0301f, safe: 0x3f6f24 },
} as const
