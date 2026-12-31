import { RARE_MOST, type RareId } from '../constants/rares'
import { totalOf } from '../inventory/inventory'
import type { PlayerDoc } from '../player/PlayerDoc'

export function isRareId(value: string): value is RareId {
  return value in RARE_MOST
}

/** How many of a rare one the player has or has coming: Bolsa, Baú, standing, in Danilo's box, with Dona Cida or in the mailbox. */
export function raresOwned(doc: PlayerDoc, id: RareId): number {
  const { inventory, chest, shipping, layout, forge, mailbox } = doc
  const standing = layout.placed.filter(({ frame }) => frame === id).length
  const coming = [...forge.crafts, ...mailbox.flatMap(({ attachments = [] }) => attachments)]
  const onTheWay = coming.reduce(
    (total, parcel) => total + (parcel.itemId === id && !('claimedAt' in parcel && parcel.claimedAt) ? parcel.qty : 0),
    0,
  )
  return totalOf(inventory, id) + totalOf(chest, id) + totalOf(shipping.items, id) + standing + onTheWay
}

/** Whether one more may come to them. */
export function mayHaveAnother(doc: PlayerDoc, id: RareId): boolean {
  return raresOwned(doc, id) < RARE_MOST[id]
}
