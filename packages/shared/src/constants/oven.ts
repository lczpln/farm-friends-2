import { BARN_ITEM_ID } from '../items/barn'
import { COOP_ITEM_ID } from '../items/coop'
import { MATERIAL_ID } from '../items/materials'
import { MONJOLO } from './monjolo'
import { recipe } from './recipe'

/** The wood oven in the yard (#263). */
export const OVEN = {
  /** How many is each recipe's `lenha`. Cooking takes none of the farmer's own energy (Lucas 2026-12-27). */
  fuel: MATERIAL_ID.lenha,
  /** By Nível. Batches already in keep their stored deadline. Prices and work: Lucas 2026-12-27 and 29 (docs/design/cozinha.md). */
  recipes: [
    recipe(
      'amendoim-torrado',
      'Amendoim torrado',
      { level: 16, minutes: 2, energy: 10, price: 400, work: 0.2 },
      { amendoim: 5 },
    ),
    recipe('milho-assado', 'Milho assado', { level: 16, minutes: 5, energy: 10, price: 800, work: 0.4 }, { milho: 2 }),
    recipe(
      'broa-de-milho',
      'Broa de milho',
      { level: 16, minutes: 10, energy: 11, price: 950, work: 0.8 },
      { [MONJOLO.product]: 1 },
    ),
    recipe(
      'doce-de-abobora',
      'Doce de abóbora',
      { level: 16, minutes: 25, energy: 12, price: 1_200, work: 1.6 },
      { abobora: 1 },
    ),
    recipe(
      'legumes-assados',
      'Legumes assados',
      { level: 17, minutes: 25, energy: 13, price: 550, work: 1.8 },
      { abobrinha: 1, cenoura: 1, beterraba: 1 },
    ),
    recipe('pao-caseiro', 'Pão caseiro', { level: 17, minutes: 35, energy: 14, price: 700, work: 2 }, { trigo: 2 }),
    recipe(
      'tilapia-assada',
      'Tilápia assada',
      { level: 18, minutes: 8, energy: 10, price: 200, work: 0.6 },
      { 'peixe-tilapia': 1 },
    ),
    recipe(
      'batata-assada',
      'Batata assada',
      { level: 18, minutes: 15, energy: 11, price: 1_050, work: 1 },
      { batata: 2 },
    ),
    recipe(
      'quibe-de-abobora',
      'Quibe de abóbora',
      { level: 20, minutes: 40, energy: 18, price: 2_400, work: 2.4 },
      { trigo: 1, abobora: 1, hortela: 1 },
    ),
    recipe(
      'postas-de-dourado',
      'Postas de dourado',
      { level: 21, minutes: 20, energy: 11, price: 850, work: 1.4 },
      { 'peixe-dourado': 1 },
    ),
    recipe(
      'tomate-seco',
      'Tomate seco',
      { level: 21, minutes: 45, energy: 12, price: 2_000, work: 2.4 },
      { tomate: 2 },
    ),
    recipe(
      'bolo-de-laranja',
      'Bolo de laranja',
      { level: 22, minutes: 50, energy: 19, price: 2_450, work: 2.8 },
      { trigo: 1, [COOP_ITEM_ID.ovo]: 1, 'fruta-laranja': 1 },
    ),
    recipe(
      'cuca-de-uva',
      'Cuca de uva',
      { level: 23, minutes: 60, energy: 19, price: 2_450, work: 3 },
      { trigo: 1, [COOP_ITEM_ID.ovo]: 1, 'fruta-uva': 2 },
    ),
    recipe(
      'file-de-truta',
      'Filé de truta',
      { level: 24, minutes: 30, energy: 13, price: 1_700, work: 2.2 },
      { 'peixe-truta': 1 },
    ),
    recipe(
      'torta-de-morango',
      'Torta de morango',
      { level: 24, minutes: 75, energy: 21, price: 3_700, work: 3.4 },
      { trigo: 1, [COOP_ITEM_ID.ovo]: 1, morango: 2 },
    ),
    recipe(
      'pimentao-recheado',
      'Pimentão recheado',
      { level: 25, minutes: 40, energy: 20, price: 3_400, work: 2.6 },
      { pimentao: 2, arroz: 1, tomate: 1 },
    ),
    recipe(
      'granola-da-roca',
      'Granola da roça',
      { level: 26, minutes: 20, energy: 16, price: 1_900, work: 1.6 },
      { aveia: 1, amaranto: 1, gergelim: 1 },
    ),
    recipe(
      'batata-doce-assada',
      'Batata-doce assada',
      { level: 27, minutes: 60, energy: 11, price: 2_400, work: 3 },
      { 'batata-doce': 1 },
    ),
    recipe(
      'pao-de-alho',
      'Pão de alho',
      { level: 28, minutes: 15, energy: 16, price: 1_850, work: 1.2 },
      { trigo: 1, alho: 1, salsa: 1 },
    ),
    recipe(
      'pudim-de-leite',
      'Pudim de leite',
      { level: 30, minutes: 90, energy: 23, price: 3_150, work: 4 },
      { [BARN_ITEM_ID.leiteVaca]: 1, [COOP_ITEM_ID.ovo]: 2 },
    ),
    recipe(
      'berinjela-a-parmegiana',
      'Berinjela à parmegiana',
      { level: 31, minutes: 45, energy: 25, price: 6_700, work: 3.4 },
      { berinjela: 2, tomate: 1, [BARN_ITEM_ID.queijo]: 1 },
    ),
    recipe(
      'pizza-de-rucula',
      'Pizza de rúcula',
      { level: 32, minutes: 12, energy: 22, price: 5_000, work: 1 },
      { trigo: 1, [BARN_ITEM_ID.queijo]: 1, rucula: 1 },
    ),
    recipe(
      'biscoito-de-araruta',
      'Biscoito de araruta',
      { level: 34, minutes: 25, energy: 18, price: 2_800, work: 2 },
      { araruta: 1, [COOP_ITEM_ID.ovo]: 1 },
    ),
    recipe(
      'abobrinha-recheada',
      'Abobrinha recheada',
      { level: 35, minutes: 30, energy: 23, price: 8_200, work: 2.4 },
      { abobrinha: 2, [BARN_ITEM_ID.queijoCabra]: 1, tomate: 1 },
    ),
    recipe(
      'couve-flor-gratinada',
      'Couve-flor gratinada',
      { level: 37, minutes: 35, energy: 26, price: 13_000, work: 2.8 },
      { 'couve-flor': 1, [BARN_ITEM_ID.queijoCabra]: 1, [BARN_ITEM_ID.leiteCabra]: 1 },
    ),
    recipe(
      'sufle-de-chuchu',
      'Suflê de chuchu',
      { level: 39, minutes: 40, energy: 25, price: 6_800, work: 3.2 },
      { chuchu: 2, [COOP_ITEM_ID.ovo]: 1, [BARN_ITEM_ID.queijo]: 1 },
    ),
    recipe(
      'bolo-de-mandioca',
      'Bolo de mandioca',
      { level: 41, minutes: 90, energy: 27, price: 6_900, work: 4.4 },
      { mandioca: 2, [COOP_ITEM_ID.ovo]: 1, [BARN_ITEM_ID.leiteVaca]: 1 },
    ),
    recipe(
      'pao-de-graos',
      'Pão de grãos',
      { level: 42, minutes: 60, energy: 21, price: 4_450, work: 3.8 },
      { trigo: 1, linhaca: 1, girassol: 1 },
    ),
    recipe(
      'pintado-na-telha',
      'Pintado na telha',
      { level: 46, minutes: 50, energy: 28, price: 5_700, work: 4 },
      { 'peixe-pintado': 1, batata: 1, cebola: 1 },
    ),
    recipe(
      'biscoito-de-gengibre',
      'Biscoito de gengibre',
      { level: 49, minutes: 20, energy: 20, price: 3_150, work: 1.6 },
      { trigo: 1, gengibre: 1, [COOP_ITEM_ID.ovo]: 1 },
    ),
    recipe(
      'cara-do-ar-gratinado',
      'Cará-do-ar gratinado',
      { level: 50, minutes: 60, energy: 28, price: 9_400, work: 4.4 },
      { 'cara-do-ar': 2, [BARN_ITEM_ID.queijo]: 1, [BARN_ITEM_ID.leiteVaca]: 1 },
    ),
    recipe(
      'matrinxa-assada',
      'Matrinxã assada',
      { level: 59, minutes: 75, energy: 30, price: 6_400, work: 4.8 },
      { 'peixe-matrinxa': 1, curcuma: 1, cebola: 1 },
    ),
    recipe(
      'pao-de-cara',
      'Pão de cará',
      { level: 66, minutes: 120, energy: 27, price: 4_950, work: 5 },
      { cara: 1, trigo: 1, [COOP_ITEM_ID.ovo]: 1 },
    ),
  ],
} as const

export type OvenRecipe = (typeof OVEN.recipes)[number]
export type OvenProduct = OvenRecipe['product']

export function recipeFor(product: string): OvenRecipe | undefined {
  return OVEN.recipes.find((recipe) => recipe.product === product)
}

export function isOvenProduct(value: unknown): value is OvenProduct {
  return OVEN.recipes.some(({ product }) => product === value)
}
