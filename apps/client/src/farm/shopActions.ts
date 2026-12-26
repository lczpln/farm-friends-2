import { INVENTORY, roomFor, type PlayerDoc } from '@ff2/shared'
import type { BagAction } from '../ui/BagPanel'
import { SHOP_TEXT } from '../constants/shop'
import { formatReis } from '../ui/formatReis'

/** The most units, up to `most`, that `reis` pays for. */
function payable(costOf: (qty: number) => number, reis: number, most: number): number {
  let qty = most
  while (qty > 0 && costOf(qty) > reis) qty--
  return qty
}

/**
 * One purchase never exceeds a stack, what is offered, what fits or what can be paid. `costOf` is what a quantity
 * costs together: a discount is rounded on the whole purchase.
 */
export function buyAction(
  doc: PlayerDoc,
  itemId: string,
  costOf: (qty: number) => number,
  level: number,
  run: BagAction['run'],
  stock: number = INVENTORY.stackMax,
  delivery: 'now' | 'order' = 'now',
  shortfall?: () => void,
): BagAction {
  if (doc.progress.level < level) return { label: SHOP_TEXT.level(level), disabled: true, locked: true }
  if (stock <= 0) return { label: SHOP_TEXT.soldOut, disabled: true }
  const room = delivery === 'order' ? stock : roomFor(doc.inventory, INVENTORY.bagSlots, itemId)
  if (!room) return { label: SHOP_TEXT.full, disabled: true }
  const price = costOf(1)
  if (doc.wallet.reis < price)
    return { label: SHOP_TEXT.missing(formatReis(price - doc.wallet.reis)), disabled: true, onDisabled: shortfall }
  return {
    label: SHOP_TEXT.buy,
    max: payable(costOf, doc.wallet.reis, Math.min(INVENTORY.stackMax, room, stock)),
    run,
  }
}
