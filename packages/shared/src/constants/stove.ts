import { FISH, fishItemId } from '../fishing/catalogue'
import { COOP_ITEM_ID } from '../items/coop'
import { BARN_ITEM_ID } from '../items/barn'
import { MONJOLO } from './monjolo'

/** In a recipe, any common fish. A rare one never goes in the pan (Lucas 2026-12-26). */
export const COMMON_FISH = 'peixe-comum'
const COMMON_FISH_IDS: readonly string[] = FISH.filter(({ rarity }) => rarity === 'comum').map(fishItemId)

export interface Ingredient {
  itemId: string
  units: number
}

/** The items that serve as an ingredient. */
export function itemsServingAs(itemId: string): readonly string[] {
  return itemId === COMMON_FISH ? COMMON_FISH_IDS : [itemId]
}

/** The house renovation that brings the kitchen (`houseTierOf`). */
export const KITCHEN_TIER = 1

/** The stove of the farmhouse's kitchen (#803). It burns no wood: cooking takes the farmer's own energy (Lucas). */
export const STOVE = {
  /** Energy each unit that goes in the pan costs. */
  energyPerUnit: 1,
  /** `energy` is what eating gives, `work` what making it is worth as XP (`cookingXp`). Numbers: Lucas 2026-12-27. */
  recipes: [
    {
      product: 'sashimi',
      name: 'Sashimi',
      ingredients: [{ itemId: COMMON_FISH, units: 1 }],
      level: 15,
      minutes: 2,
      energy: 10,
      price: 180,
      work: 1,
    },
    {
      product: 'pamonha',
      name: 'Pamonha',
      ingredients: [{ itemId: 'milho', units: 2 }],
      level: 15,
      minutes: 10,
      energy: 15,
      price: 1_200,
      work: 2,
    },
    {
      product: 'peixe-frito',
      name: 'Peixe frito',
      ingredients: [
        { itemId: COMMON_FISH, units: 2 },
        { itemId: MONJOLO.product, units: 1 },
      ],
      level: 19,
      minutes: 8,
      energy: 18,
      price: 2_100,
      work: 3,
    },
    {
      product: 'moqueca',
      name: 'Moqueca',
      ingredients: [
        { itemId: COMMON_FISH, units: 3 },
        { itemId: 'tomate', units: 1 },
        { itemId: 'abobora', units: 1 },
      ],
      level: 21,
      minutes: 25,
      energy: 22,
      price: 4_400,
      work: 5,
    },
    {
      product: 'ovo-cozido',
      name: 'Ovo cozido',
      ingredients: [{ itemId: COOP_ITEM_ID.ovo, units: 1 }],
      level: 22,
      minutes: 5,
      energy: 15,
      price: 1_050,
      work: 1,
    },
    {
      product: 'cuscuz-com-ovo',
      name: 'Cuscuz com ovo',
      ingredients: [
        { itemId: MONJOLO.product, units: 1 },
        { itemId: COOP_ITEM_ID.ovo, units: 1 },
      ],
      level: 23,
      minutes: 12,
      energy: 18,
      price: 3_200,
      work: 2.5,
    },
    {
      product: 'omelete-caipira',
      name: 'Omelete caipira',
      ingredients: [
        { itemId: 'milho', units: 1 },
        { itemId: COOP_ITEM_ID.ovo, units: 2 },
        { itemId: 'cenoura', units: 1 },
      ],
      level: 24,
      minutes: 20,
      energy: 20,
      price: 5_000,
      work: 4.5,
    },
    {
      product: 'bolo-de-fuba',
      name: 'Bolo de fubá',
      ingredients: [
        { itemId: MONJOLO.product, units: 2 },
        { itemId: COOP_ITEM_ID.ovo, units: 2 },
        { itemId: BARN_ITEM_ID.leiteVaca, units: 1 },
      ],
      level: 30,
      minutes: 30,
      energy: 25,
      price: 9_800,
      work: 6,
    },
  ],
} as const

export type StoveRecipe = (typeof STOVE.recipes)[number]
export type StoveProduct = StoveRecipe['product']

export function stoveRecipeFor(product: string): StoveRecipe | undefined {
  return STOVE.recipes.find((recipe) => recipe.product === product)
}

export function isStoveProduct(value: unknown): value is StoveProduct {
  return STOVE.recipes.some(({ product }) => product === value)
}

/** The farmer's energy that cooking a recipe takes. */
export function cookingEnergyOf({ ingredients }: { ingredients: readonly Ingredient[] }): number {
  return STOVE.energyPerUnit * ingredients.reduce((sum, { units }) => sum + units, 0)
}
