import { ITEM_KIND, type ItemKind } from '@ff2/shared'

/** Words in the receipt's rows: a reason too long for one takes two, never squeezed letters. */
export type ReceiptRows = readonly string[]

/** What the sale lists say of an item nobody buys: the plank refuses, the receipt says what the item is for. */
export const SALE_LOCK = {
  label: 'Não se vende',
  /** The plank at Tia Lurdinha's for what sells, only not to her. */
  notHere: 'Ela não compra',
  decoration: ['Enfeita', 'a fazenda'],
  /** What was neither planted nor picked, at Tia Lurdinha's: it sells, only not to her. */
  notToLurdinha: ['Venda para', 'o Danilo'],
} as const

export const SALE_LOCK_USE: Partial<Record<ItemKind, ReceiptRows>> = {
  [ITEM_KIND.rod]: ['Use na pesca'],
  [ITEM_KIND.seed]: ['Plante na horta'],
  [ITEM_KIND.sapling]: ['Plante na grama'],
  [ITEM_KIND.bait]: ['Use na pesca'],
  [ITEM_KIND.feed]: ['Comida', 'dos animais'],
  [ITEM_KIND.machine]: ['Coloque', 'na fazenda'],
  [ITEM_KIND.whistle]: ['Chama', 'seu cavalo'],
}
