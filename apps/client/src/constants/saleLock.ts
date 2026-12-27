import { ITEM_KIND, type ItemKind } from '@ff2/shared'

/** Words in the receipt's rows: a reason too long for one takes two, never squeezed letters. */
export type ReceiptRows = readonly string[]

/** What the sale lists say of an item nobody buys: the plank refuses, the receipt says what the item is for. */
export const SALE_LOCK = {
  label: 'Não se vende',
  decoration: ['Enfeita', 'a fazenda'],
} as const

export const SALE_LOCK_USE: Partial<Record<ItemKind, ReceiptRows>> = {
  [ITEM_KIND.rod]: ['Fica com você'],
  [ITEM_KIND.bar]: ['Usada na forja'],
  [ITEM_KIND.ore]: ['Vira barra', 'na forja'],
  [ITEM_KIND.seed]: ['Plante na horta'],
  [ITEM_KIND.sapling]: ['Plante na grama'],
  [ITEM_KIND.bait]: ['Use na pesca'],
  [ITEM_KIND.feed]: ['Comida', 'dos animais'],
  [ITEM_KIND.machine]: ['Coloque', 'na fazenda'],
}
