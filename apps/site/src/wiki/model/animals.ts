/** The coop and the barn, read from the animal rules (what the buildings cost is in buildings.ts). */
import {
  BARN_ITEM_ID,
  BARN_SIZES,
  CHEESE_VALUE_FACTOR,
  COOP_ITEM_ID,
  EGG_BASE_PRICE,
  MAYONNAISE_BASE_PRICE,
  COOP_SIZES,
  COW_NIVEL,
  COW_PRICE,
  EGGS_PER_NEST,
  GOAT_NIVEL,
  GOAT_PRICE,
  HEN_PRICE,
  MILK_PER_MILKING,
  PORTIONS_PER_MEAL,
  PRODUCT_STREAK_STEPS,
  RACAO_PER_CAPIM,
  RACAO_PER_MILHO,
  RACAO_PRICE,
  SILO_CAPACITY,
  itemInfo,
  type BarnAnimalKind,
} from '@ff2/shared'

export const coopFacts = {
  sizes: COOP_SIZES,
  henPrice: HEN_PRICE,
  racaoPrice: RACAO_PRICE,
  racaoPerMilho: RACAO_PER_MILHO,
  racaoPerCapim: RACAO_PER_CAPIM,
  silo: SILO_CAPACITY,
  eggsPerNest: EGGS_PER_NEST,
  portionsPerMeal: PORTIONS_PER_MEAL,
  streakSteps: PRODUCT_STREAK_STEPS,
} as const

export interface BarnAnimalRow {
  kind: BarnAnimalKind
  price: number
  level: number
}

export function barnAnimalRows(): BarnAnimalRow[] {
  return [
    { kind: 'vaca', price: COW_PRICE, level: COW_NIVEL },
    { kind: 'cabra', price: GOAT_PRICE, level: GOAT_NIVEL },
  ]
}

/** What the animals give and the machines make of it, as the game names and prices it. */
export const animalProducts = [
  COOP_ITEM_ID.ovo,
  COOP_ITEM_ID.maionese,
  BARN_ITEM_ID.leiteVaca,
  BARN_ITEM_ID.leiteCabra,
  BARN_ITEM_ID.queijo,
  BARN_ITEM_ID.queijoCabra,
].map((id) => itemInfo(id)!)

export const barnFacts = {
  sizes: BARN_SIZES,
  cheeseFactor: CHEESE_VALUE_FACTOR,
  mayonnaiseFactor: MAYONNAISE_BASE_PRICE / EGG_BASE_PRICE,
  milkPerMilking: MILK_PER_MILKING,
} as const
