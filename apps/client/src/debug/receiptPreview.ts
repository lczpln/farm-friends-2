import { brazilDay, itemInfo, priceAtQuality, type Payout } from '@ff2/shared'

/** Sample stacks for ?debug&recibo or ?debug&recibo=curto. No read or payment is sent to the server. */
export function receiptPreview(short: boolean): Payout {
  const items = Object.entries({
    milho: 8,
    tomate: 5,
    cenoura: 12,
    abobora: 2,
    alface: 9,
    morango: 4,
    girassol: 3,
    batata: 6,
    feijao: 20,
    melancia: 3,
    cebola: 4,
    couve: 8,
  }).map(([itemId, qty]) => ({ itemId, qty, quality: itemId === 'tomate' ? 2 : 0 }))
  if (short) items.length = 3
  const reis = items.reduce(
    (sum, item) => sum + priceAtQuality(itemInfo(item.itemId)!.sellPrice, item.quality) * item.qty,
    0,
  )
  return { day: brazilDay(Date.now()), items, reis, seen: false }
}
