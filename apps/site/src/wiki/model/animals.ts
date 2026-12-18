/** The coop and the barn, read from the animal rules (the buildings' own prices wait for their systems). */
import {
  BARN_SIZES,
  CHEESE_VALUE_FACTOR,
  COOP_SIZES,
  COW_NIVEL,
  COW_PRICE,
  EGG_BASE_PRICE,
  EGGS_PER_NEST,
  GOAT_NIVEL,
  GOAT_PRICE,
  HEN_PRICE,
  MILK_BASE_PRICE,
  MILK_PER_MILKING,
  PORTIONS_PER_MEAL,
  PRODUCT_STREAK_STEPS,
  RACAO_PER_CAPIM,
  RACAO_PER_MILHO,
  RACAO_PRICE,
  SILO_CAPACITY,
  cheeseBasePrice,
  type BarnAnimalKind,
} from '@ff2/shared'

export const coopFacts = {
  sizes: COOP_SIZES,
  henPrice: HEN_PRICE,
  racaoPrice: RACAO_PRICE,
  racaoPerMilho: RACAO_PER_MILHO,
  racaoPerCapim: RACAO_PER_CAPIM,
  silo: SILO_CAPACITY,
  eggPrice: EGG_BASE_PRICE,
  eggsPerNest: EGGS_PER_NEST,
  portionsPerMeal: PORTIONS_PER_MEAL,
  streakSteps: PRODUCT_STREAK_STEPS,
} as const

export interface BarnAnimalRow {
  kind: BarnAnimalKind
  price: number
  level: number
  milkPrice: number
  cheesePrice: number
}

export function barnAnimalRows(): BarnAnimalRow[] {
  return [
    {
      kind: 'vaca',
      price: COW_PRICE,
      level: COW_NIVEL,
      milkPrice: MILK_BASE_PRICE.vaca,
      cheesePrice: cheeseBasePrice('vaca'),
    },
    {
      kind: 'cabra',
      price: GOAT_PRICE,
      level: GOAT_NIVEL,
      milkPrice: MILK_BASE_PRICE.cabra,
      cheesePrice: cheeseBasePrice('cabra'),
    },
  ]
}

export const barnFacts = {
  sizes: BARN_SIZES,
  cheeseFactor: CHEESE_VALUE_FACTOR,
  milkPerMilking: MILK_PER_MILKING,
} as const
