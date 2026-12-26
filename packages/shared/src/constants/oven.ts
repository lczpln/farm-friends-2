import { MATERIAL_ID } from '../items/materials'
import { MONJOLO } from './monjolo'

export const OVEN = {
  satietyHours: 4,
  fuel: MATERIAL_ID.lenha,
  /** Shortest first. Existing batches keep their stored deadline. */
  recipes: [
    {
      input: 'amendoim',
      product: 'amendoim-torrado',
      name: 'Amendoim torrado',
      minutes: 2,
      price: 260,
      energy: 10,
      units: 5,
      level: 16,
    },
    {
      input: 'milho',
      product: 'milho-assado',
      name: 'Milho assado',
      minutes: 5,
      price: 619,
      energy: 10,
      units: 2,
      level: 16,
    },
    {
      input: 'peixe-tilapia',
      product: 'tilapia-assada',
      name: 'Tilápia assada',
      minutes: 8,
      price: 39,
      energy: 10,
      units: 1,
      level: 18,
    },
    {
      input: MONJOLO.product,
      product: 'broa-de-milho',
      name: 'Broa de milho',
      minutes: 10,
      price: 814,
      energy: 11,
      units: 1,
      level: 16,
    },
    {
      input: 'batata',
      product: 'batata-assada',
      name: 'Batata assada',
      minutes: 15,
      price: 789,
      energy: 11,
      units: 2,
      level: 18,
    },
    {
      input: 'peixe-dourado',
      product: 'postas-de-dourado',
      name: 'Postas de dourado',
      minutes: 20,
      price: 239,
      energy: 11,
      units: 1,
      level: 21,
    },
    {
      input: 'abobora',
      product: 'doce-de-abobora',
      name: 'Doce de abóbora',
      minutes: 25,
      price: 959,
      energy: 12,
      units: 1,
      level: 16,
    },
    {
      input: 'peixe-truta',
      product: 'file-de-truta',
      name: 'Filé de truta',
      minutes: 30,
      price: 594,
      energy: 13,
      units: 1,
      level: 24,
    },
    {
      input: 'tomate',
      product: 'tomate-seco',
      name: 'Tomate seco',
      minutes: 45,
      price: 1019,
      energy: 12,
      units: 2,
      level: 21,
    },
    {
      input: 'batata-doce',
      product: 'batata-doce-assada',
      name: 'Batata-doce assada',
      minutes: 60,
      price: 874,
      energy: 11,
      units: 1,
      level: 27,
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
