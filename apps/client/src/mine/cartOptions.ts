import type { BubbleOption } from '../interaction/Interactable'
import { ACTION, ACTION_ICONS } from '../constants/interaction'
import { CART_LIST_LABEL, cartStopLabel } from '../constants/mine'

const cart = { action: ACTION.cart, iconId: ACTION_ICONS.cart }

/**
 * The cart's bubble after "walk" (#649, Lucas 2026-12-23): one bubble that turns into the list of the stops the player
 * reached; with none yet, greyed with the next stop, so the tap answers and says how deep to go.
 */
export function cartBubbles(reached: readonly number[], next: number | undefined): BubbleOption[] {
  if (reached.length > 0) {
    return [{ ...cart, label: CART_LIST_LABEL, caption: { text: CART_LIST_LABEL, above: true }, opensList: true }]
  }
  if (next === undefined) return []
  const text = cartStopLabel(next)
  return [{ ...cart, stop: next, label: text, caption: { text, above: true }, empty: true }]
}

/** The list: every stop reached, a row each. */
export function cartRows(reached: readonly number[]): BubbleOption[] {
  return reached.map((floor) => ({
    ...cart,
    stop: floor,
    label: cartStopLabel(floor),
    rowText: cartStopLabel(floor),
  }))
}
