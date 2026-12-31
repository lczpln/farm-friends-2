import { isFruitTreeToFell } from '@ff2/shared'
import { ACTION, ACTION_ICONS } from '../../constants/interaction'
import { WILD_TEXT } from '../../constants/wilds'
import type { BubbleOption, ChosenAction } from '../../interaction/Interactable'

const PIECE_TARGET_PREFIX = 'piece:'

/** What "Cortar" on a fruit tree turns into: the same axe, blushing, with what is lost under it. */
export const FELL_FRUIT_TREE_BUBBLES: BubbleOption[] = [
  { action: ACTION.walk, iconId: ACTION_ICONS.walk },
  { action: ACTION.chop, iconId: ACTION_ICONS.chop, risky: true, confirmed: true, caption: WILD_TEXT.fellFruitTree },
]

/** Whether an action takes a planted fruit tree out. */
export function fellsFruitTree({ target, action }: Pick<ChosenAction, 'target' | 'action'>): boolean {
  return action === ACTION.chop && isFruitTreeToFell(target.slice(PIECE_TARGET_PREFIX.length))
}
