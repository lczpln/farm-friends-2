import type { BubbleArrangement, BubbleOption } from '../interaction/Interactable'
import { ACTION, ACTION_ICONS } from '../constants/interaction'
import { CART_DIRECT_STOPS_MAX, CART_LIST_LABEL, cartStopLabel } from '../constants/mine'

/** The cart's bubbles after "walk", and how they are laid out. */
export interface CartArc {
  options: BubbleOption[]
  arrangement: BubbleArrangement
}

const stopOption = (floor: number): BubbleOption => ({
  action: ACTION.cart,
  iconId: ACTION_ICONS.cart,
  stop: floor,
  label: cartStopLabel(floor),
})

/**
 * One numbered cart bubble per stop the player reached; with none yet, the next stop greyed, so the tap answers and
 * says how deep to go. With more stops than fit as bubbles (#649), one cart bubble that opens their list.
 */
export function cartArc(reached: readonly number[], next: number | undefined): CartArc {
  if (reached.length > CART_DIRECT_STOPS_MAX) {
    const open = { action: ACTION.cart, iconId: ACTION_ICONS.cart, label: CART_LIST_LABEL }
    return { options: [{ ...open, caption: { text: CART_LIST_LABEL, above: true } }], arrangement: 'row' }
  }
  if (reached.length > 0) {
    return { options: reached.map((floor) => ({ ...stopOption(floor), badge: floor })), arrangement: 'row' }
  }
  const options = next === undefined ? [] : [{ ...stopOption(next), badge: next, empty: true }]
  return { options, arrangement: 'row' }
}

/** The list the single cart bubble opens: every stop reached, a row each. */
export function cartList(reached: readonly number[]): CartArc {
  const options = reached.map((floor) => ({ ...stopOption(floor), rowText: cartStopLabel(floor) }))
  return { options, arrangement: 'list' }
}
