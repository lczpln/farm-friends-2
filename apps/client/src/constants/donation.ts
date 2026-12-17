import { atDensity, type DonationAmount, type VillageGoalId } from '@ff2/shared'
import { PAPER_INK } from './ui'

/** The chapel's donation paper (#174): what it says. */
export const DONATION_TEXT = {
  title: 'Caixa da capela',
  goal: {
    capela: 'Restaurar a capela',
    torre: 'Erguer a torre do sino',
    coreto: 'Reformar o coreto',
  } satisfies Record<VillageGoalId, string>,
  allDone: 'A vila está restaurada!',
  given: (reis: string) => `Você já doou ${reis} réis`,
  missingReis: (shortBy: string) => `Faltam ${shortBy} réis`,
  thanks: 'Deus lhe pague!',
} as const

/** How the donation paper looks, in screen px designed at density 1 (doubled by atDensity). */
export const DONATION_LOOK = {
  /** The paper (the notices' strip, cut to this size). */
  width: atDensity(150),
  height: atDensity(92),
  padding: atDensity(8),
  /** Rows below the title: the goal's name, its bar, the player's total, the buttons. */
  lineGap: atDensity(4),
  bar: { height: atDensity(7), border: atDensity(1) },
  barColours: { track: 0x5e3f2b, fill: 0xe2b53c, edge: PAPER_INK },
  buttonGap: atDensity(4),
  /** The paper stands this far above the box's top on the screen, kept below the HUD. */
  aboveBox: atDensity(6),
  /** A button the purse cannot pay shows this faint (a tap still says what is missing). */
  shortAlpha: 0.5,
  /** Draw order over the world (added to UI_DEPTH), under the toast. */
  depth: 20,
} as const

/** How a donation feels (#174): coins arc from the réis pill into the slot, then the box rattles. */
export const DONATION_FEEL = {
  /** Coins that fly for each amount (never more than FEEL.maxCoinsFlying). */
  coins: { 100: 2, 1_000: 4, 10_000: 6 } satisfies Record<DonationAmount, number>,
  rattle: { px: atDensity(1), swings: 3, ms: 240 },
} as const
