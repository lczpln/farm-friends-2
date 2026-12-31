import { ACTION, PAINT_ACTIONS } from '../../constants/interaction'
import type { ChosenAction } from '../../interaction/Interactable'

/** Painting actions, and planting once a seed is picked. "Plantar" itself opens the seed arc. */
export function isPaint({ action, seedId }: ChosenAction): boolean {
  return PAINT_ACTIONS.has(action) && (action !== ACTION.plant || seedId !== undefined)
}
