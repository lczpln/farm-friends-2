import { DEED, type DeedAction } from '@ff2/shared'
import { SOUND } from './audio'
import { CHARACTER_CYCLE, type CharacterCycle } from './character'
import { EFFECT, type EffectArt } from './effects'
import { ACTION } from './interaction'
import { chopFeelOf, ROCK_HIT_FEEL, WILD_SWING } from './wilds'

/** How an action looks and sounds when somebody else does it. */
export interface DeedLook {
  swing: { cycle: CharacterCycle; durationMs: number; impactMs: number }
  /** The pause on the bite. */
  holdMs: (isLast: boolean) => number
  /** What it is seen and heard doing on a map that shows nothing more of it. */
  effect: EffectArt
  sound: string
}

/** Every action there is, so one added to the game cannot be left unseen. */
export const DEED_LOOK: Readonly<Record<DeedAction, DeedLook>> = {
  [DEED.chop]: {
    swing: WILD_SWING[ACTION.chop],
    holdMs: (isLast) => chopFeelOf(isLast).holdMs,
    effect: EFFECT.chips,
    sound: SOUND.chop,
  },
  [DEED.mine]: {
    swing: WILD_SWING[ACTION.mine],
    holdMs: () => ROCK_HIT_FEEL.holdMs,
    effect: EFFECT.stoneChips,
    sound: SOUND.pickaxe,
  },
}

/** What others hold in each cycle, at the tier they own. */
export const TOOL_OF_CYCLE = {
  [CHARACTER_CYCLE.chop]: 'machado',
  [CHARACTER_CYCLE.mine]: 'picareta',
  [CHARACTER_CYCLE.fish]: 'vara',
} as const satisfies Partial<Record<CharacterCycle, string>>
