import type { Vec2 } from '@ff2/shared'
import type { ActionId } from '../constants/interaction'

/** Something on the map the player can act on. */
export interface Interactable {
  /** `zone:<kind>` or `piece:<piece id>`, the key into ACTIONS_BY_TARGET. */
  target: string
  /** Where the bubbles open, in world px. */
  anchor: Vec2
  actions: readonly ActionId[]
}

/** The choice made in the bubbles. */
export interface ChosenAction {
  target: string
  action: ActionId
}
