import { BARN_ITEM_ID } from '../items/barn'
import { COOP_ITEM_ID } from '../items/coop'
import { MONJOLO } from './monjolo'
import { OVEN } from './oven'
import { COMMON_FISH, recipe } from './recipe'

/** The house renovation that brings the kitchen (`houseTierOf`). */
export const KITCHEN_TIER = 1

/** The wood stove of the farmhouse's kitchen (#803). */
export const STOVE = {
  /** What it burns, as the oven; how many is each recipe's `lenha`. */
  fuel: OVEN.fuel,
  /** By Nível. Prices and work: Lucas 2026-12-27 and 29 (docs/design/cozinha.md). */
  recipes: [
    recipe(
      'sashimi',
      'Sashimi',
      { level: 15, minutes: 2, energy: 10, price: 60, work: 0.3, lenha: 0 },
      { [COMMON_FISH]: 1 },
    ),
    recipe('pamonha', 'Pamonha', { level: 15, minutes: 10, energy: 15, price: 1_200, work: 2 }, { milho: 2 }),
    recipe(
      'refogado-da-horta',
      'Refogado da horta',
      { level: 15, minutes: 5, energy: 10, price: 600, work: 1 },
      { taioba: 1, almeirao: 1, mostarda: 1 },
    ),
    recipe(
      'mingau-de-painco',
      'Mingau de painço',
      { level: 15, minutes: 8, energy: 11, price: 450, work: 1.5 },
      { painco: 2, milheto: 2 },
    ),
    recipe(
      'doce-de-melancia',
      'Doce de melancia',
      { level: 15, minutes: 30, energy: 12, price: 600, work: 2 },
      { melancia: 1 },
    ),
    recipe(
      'arroz-feijao-e-couve',
      'Arroz, feijão e couve',
      { level: 16, minutes: 15, energy: 15, price: 750, work: 2.5 },
      { arroz: 1, feijao: 1, couve: 1 },
    ),
    recipe(
      'caruru',
      'Caruru',
      { level: 16, minutes: 18, energy: 14, price: 1_200, work: 2.5 },
      { quiabo: 2, amendoim: 2, pimenta: 1 },
    ),
    recipe(
      'maxixada',
      'Maxixada',
      { level: 17, minutes: 15, energy: 14, price: 650, work: 2.2 },
      { maxixe: 2, 'feijao-de-corda': 1, coentro: 1 },
    ),
    recipe(
      'jilo-frito',
      'Jiló frito',
      { level: 17, minutes: 6, energy: 13, price: 1_550, work: 1.2 },
      { jilo: 2, [MONJOLO.product]: 1 },
    ),
    recipe(
      'caldo-verde',
      'Caldo verde',
      { level: 18, minutes: 20, energy: 16, price: 1_700, work: 3 },
      { batata: 2, couve: 1 },
    ),
    recipe(
      'peixe-com-salada',
      'Peixe com salada',
      { level: 18, minutes: 7, energy: 13, price: 500, work: 1.4 },
      { [COMMON_FISH]: 1, alface: 1, rabanete: 1 },
    ),
    recipe(
      'peixe-frito',
      'Peixe frito',
      { level: 19, minutes: 8, energy: 18, price: 2_100, work: 3 },
      { [COMMON_FISH]: 2, [MONJOLO.product]: 1 },
    ),
    recipe(
      'geleia-de-jabuticaba',
      'Geleia de jabuticaba',
      { level: 19, minutes: 40, energy: 13, price: 1_400, work: 3 },
      { 'fruta-jabuticaba': 3 },
    ),
    recipe(
      'angu-com-ora-pro-nobis',
      'Angu com ora-pro-nóbis',
      { level: 20, minutes: 15, energy: 17, price: 3_100, work: 3 },
      { [MONJOLO.product]: 1, 'ora-pro-nobis': 2 },
    ),
    recipe(
      'yakisoba',
      'Yakisoba',
      { level: 20, minutes: 12, energy: 17, price: 1_650, work: 2.4 },
      { trigo: 1, brocolis: 1, 'ervilha-torta': 1 },
    ),
    recipe(
      'moqueca',
      'Moqueca',
      { level: 21, minutes: 25, energy: 22, price: 4_400, work: 5 },
      { [COMMON_FISH]: 3, tomate: 1, abobora: 1 },
    ),
    recipe(
      'macarronada',
      'Macarronada',
      { level: 21, minutes: 20, energy: 19, price: 2_800, work: 3.6 },
      { trigo: 2, tomate: 1, manjericao: 1 },
    ),
    recipe(
      'ovo-cozido',
      'Ovo cozido',
      { level: 22, minutes: 5, energy: 15, price: 1_050, work: 1 },
      { [COOP_ITEM_ID.ovo]: 1 },
    ),
    recipe(
      'sopa-de-ervilha',
      'Sopa de ervilha',
      { level: 22, minutes: 35, energy: 19, price: 3_400, work: 4.2 },
      { 'ervilha-seca': 2, batata: 1, salsa: 1 },
    ),
    recipe(
      'cuscuz-com-ovo',
      'Cuscuz com ovo',
      { level: 23, minutes: 12, energy: 18, price: 3_200, work: 2.5 },
      { [MONJOLO.product]: 1, [COOP_ITEM_ID.ovo]: 1 },
    ),
    recipe(
      'panqueca-de-espinafre',
      'Panqueca de espinafre',
      { level: 23, minutes: 10, energy: 17, price: 2_100, work: 2 },
      { trigo: 1, [COOP_ITEM_ID.ovo]: 1, espinafre: 1 },
    ),
    recipe(
      'omelete-caipira',
      'Omelete caipira',
      { level: 24, minutes: 20, energy: 20, price: 4_650, work: 4.5 },
      { milho: 1, [COOP_ITEM_ID.ovo]: 2, cenoura: 1 },
    ),
    recipe(
      'sopa-de-inhame',
      'Sopa de inhame',
      { level: 25, minutes: 40, energy: 20, price: 4_200, work: 4.8 },
      { inhame: 2, agriao: 1 },
    ),
    recipe(
      'salada-de-maionese',
      'Salada de maionese',
      { level: 26, minutes: 20, energy: 20, price: 4_600, work: 4 },
      { batata: 2, cenoura: 1, [COOP_ITEM_ID.maionese]: 1 },
    ),
    recipe(
      'peixe-com-manga',
      'Peixe com manga',
      { level: 29, minutes: 15, energy: 21, price: 2_100, work: 3 },
      { [COMMON_FISH]: 2, 'fruta-manga': 1, coentro: 1 },
    ),
    recipe(
      'bolo-de-fuba',
      'Bolo de fubá',
      { level: 30, minutes: 30, energy: 25, price: 9_800, work: 6 },
      { [MONJOLO.product]: 2, [COOP_ITEM_ID.ovo]: 2, [BARN_ITEM_ID.leiteVaca]: 1 },
    ),
    recipe('pipoca', 'Pipoca', { level: 30, minutes: 3, energy: 12, price: 950, work: 0.6 }, { 'milho-pipoca': 1 }),
    recipe(
      'arroz-doce',
      'Arroz-doce',
      { level: 30, minutes: 40, energy: 21, price: 4_400, work: 5 },
      { arroz: 1, [BARN_ITEM_ID.leiteVaca]: 1 },
    ),
    recipe(
      'baiao-de-dois',
      'Baião de dois',
      { level: 31, minutes: 30, energy: 25, price: 5_100, work: 5 },
      { arroz: 1, 'feijao-de-corda': 1, [BARN_ITEM_ID.queijo]: 1 },
    ),
    recipe(
      'missoshiru',
      'Missoshiru',
      { level: 32, minutes: 8, energy: 17, price: 1_850, work: 1.6 },
      { soja: 1, nabo: 1, cebolinha: 1 },
    ),
    recipe(
      'acaraje',
      'Acarajé',
      { level: 33, minutes: 15, energy: 21, price: 2_950, work: 3 },
      { 'feijao-de-corda': 2, cebola: 1, pimenta: 1 },
    ),
    recipe(
      'tabule-de-sorgo',
      'Tabule de sorgo',
      { level: 38, minutes: 20, energy: 21, price: 3_800, work: 4 },
      { sorgo: 2, pepino: 1, hortela: 1 },
    ),
    recipe(
      'caldo-de-mandioca',
      'Caldo de mandioca',
      { level: 40, minutes: 45, energy: 26, price: 5_900, work: 5.6 },
      { mandioca: 2, cebola: 1, coentro: 1 },
    ),
    recipe(
      'mojica-de-peixe',
      'Mojica de peixe',
      { level: 43, minutes: 35, energy: 28, price: 5_000, work: 5.5 },
      { [COMMON_FISH]: 3, mandioca: 1, tomate: 1 },
    ),
    recipe(
      'grao-de-bico-refogado',
      'Grão-de-bico refogado',
      { level: 44, minutes: 30, energy: 25, price: 5_100, work: 5 },
      { 'grao-de-bico': 2, espinafre: 1, tomate: 1 },
    ),
    recipe(
      'creme-de-abobora',
      'Creme de abóbora',
      { level: 47, minutes: 25, energy: 24, price: 7_400, work: 5 },
      { abobora: 1, gengibre: 1, [BARN_ITEM_ID.leiteVaca]: 1 },
    ),
    recipe(
      'arroz-com-lentilha',
      'Arroz com lentilha',
      { level: 53, minutes: 30, energy: 26, price: 5_400, work: 5.2 },
      { arroz: 1, lentilha: 2, cebola: 1 },
    ),
    recipe(
      'quinoa-com-legumes',
      'Quinoa com legumes',
      { level: 56, minutes: 20, energy: 24, price: 3_900, work: 4 },
      { quinoa: 2, cenoura: 1, vagem: 1 },
    ),
    recipe(
      'sopa-de-cevadinha',
      'Sopa de cevadinha',
      { level: 62, minutes: 60, energy: 28, price: 6_700, work: 6 },
      { cevada: 2, cenoura: 1, repolho: 1 },
    ),
    recipe(
      'cozido-da-fazenda',
      'Cozido da fazenda',
      { level: 66, minutes: 45, energy: 30, price: 7_700, work: 6 },
      { cara: 1, milho: 1, abobora: 1 },
    ),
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
