import type { Vec2 } from '@ff2/shared'
import type { ActionId } from '../constants/interaction'

/** Something on the map the player tapped and can act on (at least: walk there). */
export interface Interactable {
  /** `ground`, `zone:<kind>` or `piece:<piece id>`. */
  target: string
  /** Where the bubbles open, in world px. */
  anchor: Vec2
  /** The tapped ground point, in tiles: where "walk" goes. */
  tile: Vec2
  /** Bubble order: "walk" first. */
  actions: readonly ActionId[]
}

/** The choice made in the bubbles. */
export interface ChosenAction {
  target: string
  action: ActionId
  tile: Vec2
}
