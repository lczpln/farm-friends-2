import { MATERIAL_ID } from '../items/materials'
import { MONJOLO } from './monjolo'

export const OVEN = {
  hours: 4,
  satietyHours: 4,
  fuel: MATERIAL_ID.lenha,
  recipes: [
    {
      input: MONJOLO.product,
      product: 'broa-de-milho',
      name: 'Broa de milho',
      price: 1000,
      energy: 10,
      units: 1,
      level: 16,
    },
    {
      input: 'abobora',
      product: 'doce-de-abobora',
      name: 'Doce de abóbora',
      price: 1100,
      energy: 12,
      units: 1,
      level: 16,
    },
    { input: 'batata', product: 'batata-assada', name: 'Batata assada', price: 960, energy: 9, units: 2, level: 18 },
    { input: 'tomate', product: 'tomate-seco', name: 'Tomate seco', price: 1100, energy: 12, units: 2, level: 21 },
  ],
} as const
export function recipeFor(product: string) {
  return OVEN.recipes.find((r) => r.product === product)
}

export function isOvenProduct(value: unknown): value is OvenProduct {
  return OVEN.recipes.some((r) => r.product === value)
}

export type OvenProduct = (typeof OVEN.recipes)[number]['product']
