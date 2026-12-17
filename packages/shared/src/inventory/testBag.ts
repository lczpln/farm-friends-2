import { INVENTORY } from '../constants/inventory'
import type { PlayerDoc } from '../player/PlayerDoc'

/** Tests: fills every free slot of the Bolsa with one unit of a different stand-in item (#410). */
export function fillBag(doc: PlayerDoc): void {
  for (let slot = doc.inventory.length; slot < INVENTORY.bagSlots; slot++) {
    doc.inventory.push({ itemId: `enchimento-${slot}`, quality: 0, qty: 1 })
  }
}
