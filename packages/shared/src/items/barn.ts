import { CHEESE_VALUE_FACTOR, MILK_BASE_PRICE, type BarnAnimalKind } from '../constants/barn'

/** Item ids of the barn (#241): each kind's milk bucket and cheese (also their atelier icon ids). */
export const BARN_ITEM_ID = {
  leiteVaca: 'leite-vaca',
  leiteCabra: 'leite-cabra',
  queijo: 'queijo',
  queijoCabra: 'queijo-cabra',
} as const

/** The milk bucket each kind of animal gives. */
export const MILK_ITEM_OF: Readonly<Record<BarnAnimalKind, string>> = {
  vaca: BARN_ITEM_ID.leiteVaca,
  cabra: BARN_ITEM_ID.leiteCabra,
}

/** The cheese the press (#246) makes from each kind's milk. */
export const CHEESE_ITEM_OF: Readonly<Record<BarnAnimalKind, string>> = {
  vaca: BARN_ITEM_ID.queijo,
  cabra: BARN_ITEM_ID.queijoCabra,
}

/** A cheese's base price (réis, tier Comum): its milk's price times the cheese factor. */
export function cheeseBasePrice(kind: BarnAnimalKind): number {
  return Math.round(MILK_BASE_PRICE[kind] * CHEESE_VALUE_FACTOR)
}
