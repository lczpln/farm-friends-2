import { MATERIAL_ID } from '../items/materials'
import { MONJOLO } from './monjolo'

export const OVEN = {
  fuel: MATERIAL_ID.lenha,
  /**
   * Shortest first. Existing batches keep their stored deadline. `work` is what making the dish is worth as XP
   * (`cookingXp`). Prices and work: Lucas 2026-12-27.
   */
  recipes: [
    {
      input: 'amendoim',
      product: 'amendoim-torrado',
      name: 'Amendoim torrado',
      minutes: 2,
      price: 400,
      energy: 10,
      units: 5,
      level: 16,
      work: 0.2,
    },
    {
      input: 'milho',
      product: 'milho-assado',
      name: 'Milho assado',
      minutes: 5,
      price: 800,
      energy: 10,
      units: 2,
      level: 16,
      work: 0.4,
    },
    {
      input: 'peixe-tilapia',
      product: 'tilapia-assada',
      name: 'Tilápia assada',
      minutes: 8,
      price: 200,
      energy: 10,
      units: 1,
      level: 18,
      work: 0.6,
    },
    {
      input: MONJOLO.product,
      product: 'broa-de-milho',
      name: 'Broa de milho',
      minutes: 10,
      price: 950,
      energy: 11,
      units: 1,
      level: 16,
      work: 0.8,
    },
    {
      input: 'batata',
      product: 'batata-assada',
      name: 'Batata assada',
      minutes: 15,
      price: 1_050,
      energy: 11,
      units: 2,
      level: 18,
      work: 1,
    },
    {
      input: 'peixe-dourado',
      product: 'postas-de-dourado',
      name: 'Postas de dourado',
      minutes: 20,
      price: 850,
      energy: 11,
      units: 1,
      level: 21,
      work: 1.4,
    },
    {
      input: 'abobora',
      product: 'doce-de-abobora',
      name: 'Doce de abóbora',
      minutes: 25,
      price: 1_200,
      energy: 12,
      units: 1,
      level: 16,
      work: 1.6,
    },
    {
      input: 'peixe-truta',
      product: 'file-de-truta',
      name: 'Filé de truta',
      minutes: 30,
      price: 1_700,
      energy: 13,
      units: 1,
      level: 24,
      work: 2.2,
    },
    {
      input: 'tomate',
      product: 'tomate-seco',
      name: 'Tomate seco',
      minutes: 45,
      price: 2_000,
      energy: 12,
      units: 2,
      level: 21,
      work: 2.4,
    },
    {
      input: 'batata-doce',
      product: 'batata-doce-assada',
      name: 'Batata-doce assada',
      minutes: 60,
      price: 2_400,
      energy: 11,
      units: 1,
      level: 27,
      work: 3,
    },
  ],
} as const
export function recipeFor(product: string) {
  return OVEN.recipes.find((r) => r.product === product)
}

export function isOvenProduct(value: unknown): value is OvenProduct {
  return OVEN.recipes.some((r) => r.product === value)
}

export type OvenProduct = (typeof OVEN.recipes)[number]['product']
