import { ITEM_KIND, type ItemKind, type SpotBuyer } from '@ff2/shared'

/** Words in the receipt's rows: a reason too long for one takes two, never squeezed letters. */
export type ReceiptRows = readonly string[]

/** What the sale lists say of an item nobody buys: the plank refuses, the receipt says what the item is for. */
export const SALE_LOCK = {
  label: 'Não se vende',
  /** The plank at Tia Lurdinha's and Ana's for what sells, only not to her. */
  notHere: 'Ela não compra',
  /** The plank at the gate's stall for a decoration. */
  notOnStall: 'Não vai na banca',
  /** What sells, only not here: a decoration on the stall, or what is not of Tia Lurdinha's or Ana's trade. */
  onlyToDanilo: ['Venda para', 'o Danilo'],
  /** What somebody else in the village buys on the spot: who is in a hurry wants to know who pays now. */
  onTheSpotTo: {
    lurdinha: ['Venda para a tia', 'ou o Danilo'],
    ana: ['Venda para a Ana', 'ou o Danilo'],
  } satisfies Record<SpotBuyer, ReceiptRows>,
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
