import { DECORATION, decorationById, isDecorationAtCarpentry, type DecorationId, type PlayerDoc } from '@ff2/shared'
import { DECORATION_TAB, decorationName, decorationWords } from '../constants/decoration'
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
    tabIcon: DECORATION_TAB.iconId,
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
        locked: doc.progress.level < piece.nivel,
      })),
    nameOf: (entry) => decorationName(pieceOf(entry)),
    descriptionOf: (entry) => decorationWords(pieceOf(entry)),
    dealOf: (entry) => ({ kind: 'price', unit: pieceOf(entry).reis, qty: 1 }),
    actionOf: (entry) => {
      const piece = pieceOf(entry)
      return buyAction(doc, piece.id, piece.reis, piece.nivel, (qty, centre) => buy(piece.id, qty, centre))
    },
  }
}
