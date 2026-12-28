import { CROP_ROLE, WATER_NEED, type CropRole, type WaterNeed } from './types'

/** One crop beside the ladder: id, name, role, grow minutes, unlock level, seed, sell per unit, units, XP, water. */
export type RoleCropRow = readonly [
  id: string,
  name: string,
  role: CropRole,
  minutes: number,
  unlockLevel: number,
  seedPrice: number,
  sellPrice: number,
  units: number,
  xp: number,
  water: WaterNeed,
]

const { fast, slow, xp } = CROP_ROLE
const { low, medium, high } = WATER_NEED

/**
 * The crops that stand beside the 17 of the ladder (#324, Lucas 2026-12-27; docs/design/crops-future.md): each trades
 * réis, XP and time against the newest ladder crop of its Nível, so none of them moves the pace the ladder sets. Their
 * times follow the crops' real cycles. crops.test.ts holds each role to its rule.
 */
export const ROLE_CROPS: readonly RoleCropRow[] = [
  ['brocolis', 'Brócolis', fast, 55, 16, 180, 230, 2, 42, medium],
  ['arroz', 'Arroz', slow, 170, 16, 380, 200, 5, 86, high],
  ['jilo', 'Jiló', fast, 60, 17, 210, 130, 4, 46, medium],
  ['amaranto', 'Amaranto', fast, 65, 19, 230, 120, 5, 46, low],
  ['ora-pro-nobis', 'Ora-pro-nóbis', fast, 110, 20, 390, 340, 3, 78, low],
  ['ervilha-seca', 'Ervilha seca', xp, 225, 22, 690, 370, 5, 180, medium],
  ['inhame', 'Inhame', slow, 375, 24, 1090, 720, 4, 150, high],
  ['pimentao', 'Pimentão', fast, 135, 25, 560, 370, 4, 80, medium],
  ['aveia', 'Aveia', xp, 245, 26, 860, 450, 5, 180, medium],
  ['alho', 'Alho', slow, 420, 28, 1150, 610, 5, 150, medium],
  ['mamona', 'Mamona', xp, 255, 29, 880, 580, 4, 180, low],
  ['berinjela', 'Berinjela', fast, 150, 31, 630, 550, 3, 84, medium],
  ['soja', 'Soja', xp, 270, 32, 900, 480, 5, 180, medium],
  ['araruta', 'Araruta', slow, 500, 34, 1260, 830, 4, 150, low],
  ['sorgo', 'Sorgo', fast, 180, 38, 730, 380, 5, 87, low],
  ['mandioca', 'Mandioca', slow, 600, 40, 1300, 860, 4, 150, low],
  ['linhaca', 'Linhaça', xp, 290, 42, 980, 520, 5, 180, low],
  ['grao-de-bico', 'Grão-de-bico', fast, 190, 44, 770, 400, 5, 92, medium],
  ['gengibre', 'Gengibre', slow, 660, 47, 1330, 880, 4, 150, high],
  ['cara-do-ar', 'Cará-do-ar', xp, 300, 50, 1000, 660, 4, 180, medium],
  ['lentilha', 'Lentilha', fast, 205, 53, 820, 430, 5, 99, low],
  ['quinoa', 'Quinoa', xp, 315, 56, 1040, 540, 5, 180, low],
  ['curcuma', 'Cúrcuma', slow, 720, 59, 1360, 720, 5, 150, high],
  ['cevada', 'Cevada', fast, 235, 62, 1000, 520, 5, 114, high],
  ['cara', 'Cará', xp, 400, 66, 1080, 710, 4, 180, medium],
]

/** Their growth stages, as drawn in each atelier piece: the first is what goes in the ground, the last is ripe. */
export const ROLE_CROP_STAGES: Readonly<Record<string, readonly string[]>> = {
  brocolis: ['semente', 'broto', 'jovem', 'cabeca', 'maduro'],
  arroz: ['semente', 'broto', 'jovem', 'espiga', 'maduro'],
  jilo: ['semente', 'broto', 'jovem', 'flor', 'maduro'],
  amaranto: ['semente', 'broto', 'jovem', 'pendao', 'maduro'],
  'ora-pro-nobis': ['estaca', 'broto', 'jovem', 'crescida', 'maduro'],
  'ervilha-seca': ['semente', 'broto', 'jovem', 'flor', 'maduro'],
  inhame: ['muda', 'broto', 'jovem', 'crescida', 'maduro'],
  pimentao: ['semente', 'broto', 'jovem', 'verde', 'maduro'],
  aveia: ['semente', 'broto', 'jovem', 'espiga', 'maduro'],
  alho: ['dente', 'broto', 'jovem', 'haste', 'maduro'],
  mamona: ['semente', 'broto', 'jovem', 'flor', 'maduro'],
  berinjela: ['semente', 'broto', 'jovem', 'flor', 'maduro'],
  soja: ['semente', 'broto', 'jovem', 'flor', 'maduro'],
  araruta: ['rizoma', 'broto', 'jovem', 'flor', 'maduro'],
  sorgo: ['semente', 'broto', 'jovem', 'espiga', 'maduro'],
  mandioca: ['maniva', 'broto', 'jovem', 'crescida', 'madura'],
  linhaca: ['semente', 'broto', 'jovem', 'flor', 'maduro'],
  'grao-de-bico': ['semente', 'broto', 'jovem', 'flor', 'maduro'],
  gengibre: ['rizoma', 'broto', 'jovem', 'crescida', 'maduro'],
  'cara-do-ar': ['muda', 'broto', 'jovem', 'crescida', 'maduro'],
  lentilha: ['semente', 'broto', 'jovem', 'flor', 'maduro'],
  quinoa: ['semente', 'broto', 'jovem', 'pendao', 'maduro'],
  curcuma: ['rizoma', 'broto', 'jovem', 'flor', 'maduro'],
  cevada: ['semente', 'broto', 'jovem', 'espiga', 'maduro'],
  cara: ['muda', 'broto', 'jovem', 'crescida', 'maduro'],
}

/** Their climate, as the ladder's own (crops.ts). */
export const ROLE_CROP_CLIMATE: Readonly<Record<string, readonly [minC: number, maxC: number, hatesRain: boolean]>> = {
  brocolis: [12, 23, false],
  arroz: [20, 32, false],
  jilo: [19, 30, false],
  amaranto: [18, 30, false],
  'ora-pro-nobis': [17, 30, false],
  'ervilha-seca': [11, 21, true],
  inhame: [20, 31, false],
  pimentao: [18, 27, false],
  aveia: [11, 22, false],
  alho: [11, 20, true],
  mamona: [20, 31, false],
  berinjela: [19, 30, false],
  soja: [20, 30, false],
  araruta: [20, 31, false],
  sorgo: [20, 32, false],
  mandioca: [15, 32, false],
  linhaca: [11, 22, true],
  'grao-de-bico': [14, 24, true],
  gengibre: [19, 30, false],
  'cara-do-ar': [20, 31, false],
  lentilha: [11, 21, true],
  quinoa: [14, 26, true],
  curcuma: [20, 31, false],
  cevada: [11, 21, true],
  cara: [20, 31, false],
}

/** The ones that take a frost. */
export const ROLE_CROP_FROST_HARDY: readonly string[] = [
  'brocolis',
  'ervilha-seca',
  'aveia',
  'alho',
  'linhaca',
  'grao-de-bico',
  'lentilha',
  'cevada',
]
