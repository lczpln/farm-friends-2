import {
  DECORATION,
  decorationById,
  decorationName,
  isDecorationAtCarpentry,
  shopPriceFor,
  type DecorationId,
  type PlayerDoc,
} from '@ff2/shared'
import { decorationHint } from '../constants/shop'
import { buyDeal } from '../ui/bag/perkPrice'
import { levelLock } from '../ui/bag/shopModel'
import { DECORATION_TAB, decorationWords } from '../constants/decoration'
import { buyAction } from '../farm/shopActions'
import type { BagEntry, BagPoint, BagView } from '../ui/BagPanel'

/** Hidden families take no space. A fresh list on every redraw also handles Brasília midnight. */
export function decorationView(
  doc: PlayerDoc,
  now: () => number,
  buy: (id: DecorationId, qty: number, cell: BagPoint) => void,
): BagView {
  const available = () => {
    const at = now()
    return DECORATION.filter((piece) => isDecorationAtCarpentry(piece, at))
  }
  const pieceOf = (entry: BagEntry) => decorationById(entry.itemId as DecorationId)
  return {
    shop: true,
    get tabIcon() {
      return doc.progress.level < decorationById(DECORATION_TAB.iconId).nivel
        ? DECORATION_TAB.hiddenIcon
        : DECORATION_TAB.iconId
    },
    title: () => DECORATION_TAB.title,
    emptyTitle: DECORATION_TAB.title,
    get families() {
      return [...new Set(available().map((piece) => piece.family))]
    },
    entries: () =>
      available().map((piece) => ({
        itemId: piece.id,
        quality: 0,
        qty: 0,
        label: '',
        family: piece.family,
        ...levelLock(doc.progress.level < piece.nivel, decorationHint(piece)),
      })),
    nameOf: (entry) => decorationName(pieceOf(entry)),
    descriptionOf: (entry) => decorationWords(pieceOf(entry)),
    dealOf: (entry, qty) => buyDeal(doc, pieceOf(entry).reis, now(), qty),
    actionOf: (entry) => {
      const piece = pieceOf(entry)
      return buyAction(
        doc,
        piece.id,
        (qty) => shopPriceFor(doc, piece.reis, now(), qty),
        piece.nivel,
        (qty, centre) => buy(piece.id, qty, centre),
      )
    },
  }
}
