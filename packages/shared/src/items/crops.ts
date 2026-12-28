import { MINUTE_MS } from '../constants/time'
import { ROLE_CROP_CLIMATE, ROLE_CROP_FROST_HARDY, ROLE_CROP_STAGES, ROLE_CROPS, type RoleCropRow } from './roleCrops'
import { CROP_ROLE, WATER_NEED, type CropClimate, type CropSheet, type WaterNeed } from './types'

/** One row of the ladder: id, name, grow minutes, unlock level, seed, sell per unit, units, XP, water. */
type LadderRow = readonly [string, string, number, number, number, number, number, number, WaterNeed]

const { low, medium, high } = WATER_NEED

/**
 * The 17 crops of the decided ladder (docs/design/crops-game-table.md section 1, made by tools/crops/ladder.py).
 * Change the ladder there and copy the numbers here; crops.test.ts checks the ladder's rules.
 */
const LADDER: readonly LadderRow[] = [
  ['rabanete', 'Rabanete', 2, 1, 2, 2, 3, 3, medium],
  ['alface', 'Alface', 5, 1, 6, 15, 1, 7, high],
  ['feijao', 'Feijão', 8, 2, 10, 7, 4, 11, medium],
  ['couve', 'Couve', 12, 3, 15, 15, 3, 15, high],
  ['melancia', 'Melancia', 20, 5, 30, 80, 1, 22, high],
  ['cenoura', 'Cenoura', 30, 7, 55, 35, 4, 30, medium],
  ['amendoim', 'Amendoim', 45, 9, 90, 50, 5, 42, low],
  ['girassol', 'Girassol', 60, 11, 130, 350, 1, 53, low],
  ['milho', 'Milho', 90, 13, 220, 300, 2, 73, medium],
  ['abobora', 'Abóbora', 120, 15, 330, 880, 1, 92, medium],
  ['batata', 'Batata', 180, 18, 560, 370, 4, 127, medium],
  ['tomate', 'Tomate', 240, 21, 830, 440, 5, 160, high],
  ['morango', 'Morango', 255, 24, 1000, 440, 6, 160, high],
  ['batata-doce', 'Batata-doce', 270, 27, 1060, 690, 4, 160, low],
  ['milho-pipoca', 'Milho-pipoca', 300, 30, 1080, 570, 5, 160, medium],
  ['cebola', 'Cebola', 315, 33, 1100, 490, 6, 160, medium],
  ['algodao', 'Algodão', 330, 36, 1170, 770, 4, 160, low],
]

/**
 * Growth stages of each crop, as drawn in its atelier piece (frame `<crop>_<stage>`): the first is the seed in the
 * ground, the last is ripe. Growth time is split evenly over the stages before ripe.
 */
const STAGES: Readonly<Record<string, readonly string[]>> = {
  rabanete: ['semente', 'broto', 'jovem', 'maduro'],
  alface: ['semente', 'broto', 'jovem', 'maduro'],
  feijao: ['semente', 'broto', 'jovem', 'flor', 'maduro'],
  couve: ['semente', 'broto', 'jovem', 'maduro'],
  melancia: ['semente', 'broto', 'rama', 'flor', 'maduro'],
  cenoura: ['semente', 'broto', 'jovem', 'maduro'],
  amendoim: ['semente', 'broto', 'jovem', 'flor', 'maduro'],
  girassol: ['semente', 'broto', 'jovem', 'botao', 'maduro'],
  milho: ['semente', 'broto', 'jovem', 'pendao', 'maduro'],
  abobora: ['semente', 'broto', 'rama', 'flor', 'maduro'],
  batata: ['semente', 'broto', 'jovem', 'flor', 'maduro'],
  tomate: ['semente', 'broto', 'jovem', 'flor', 'verde', 'maduro'],
  morango: ['semente', 'broto', 'jovem', 'flor', 'maduro'],
  'batata-doce': ['semente', 'broto', 'jovem', 'rama', 'maduro'],
  'milho-pipoca': ['semente', 'broto', 'jovem', 'pendao', 'maduro'],
  cebola: ['semente', 'broto', 'jovem', 'bulbo', 'maduro'],
  algodao: ['semente', 'broto', 'jovem', 'flor', 'maduro'],
  ...ROLE_CROP_STAGES,
}

/**
 * Temperature range (°C) of full-speed growth and whether rain hurts, per crop (docs/design/crop-seasons.md
 * section 3). Rule for new crops: in every biome and month at least one crop of 4 h or more (Nível 21 on) grows at full speed
 * (`pnpm exec tsx tools/crops/season-sim.ts --check`).
 */
const CLIMATE: Readonly<Record<string, readonly [minC: number, maxC: number, hatesRain: boolean]>> = {
  rabanete: [12, 26, false],
  alface: [12, 21, true],
  feijao: [17, 27, false],
  couve: [12, 25, false],
  melancia: [21, 32, false],
  cenoura: [13, 21, true],
  amendoim: [21, 32, false],
  girassol: [18, 27, false],
  milho: [20, 30, false],
  abobora: [20, 30, false],
  batata: [13, 20, true],
  tomate: [17, 24, true],
  morango: [13, 20, true],
  'batata-doce': [21, 32, false],
  'milho-pipoca': [18, 30, false],
  cebola: [13, 24, true],
  algodao: [20, 30, true],
  ...ROLE_CROP_CLIMATE,
}

/**
 * Crops that take a frost (owner 2026-12-18: "igual ao real", marked one by one). Sources: ESALQ/USP "Geada" (kale avoids freezing;
 * tomato and potato leaves cannot acclimate) and FAO frost-protection tables 4.1/4.4/4.5 (kale and cabbage the most tolerant
 * vegetables; radish, carrot and onion moderate; lettuce, strawberry, potato, tomato, bean and sweet potato most susceptible;
 * sunflower the hardiest grain, -2 to -3 °C in flower). Lettuce and strawberry are therefore NOT hardy.
 */
const FROST_HARDY: ReadonlySet<string> = new Set([
  'couve',
  'cenoura',
  'cebola',
  'rabanete',
  'girassol',
  ...ROLE_CROP_FROST_HARDY,
])

function climateOf(id: string): CropClimate {
  const row = CLIMATE[id]
  if (!row) throw new Error(`no climate for crop ${id}`)
  const [minC, maxC, hatesRain] = row
  return { minC, maxC, hatesRain, frostHardy: FROST_HARDY.has(id) }
}

/** Seed item ids are the crop id with this prefix (the atelier icons follow it). */
export const SEED_ID_PREFIX = 'semente-'

function cropSheet(row: RoleCropRow): CropSheet {
  const [id, name, role, minutes, unlockLevel, seedPrice, sellPrice, units, xp, water] = row
  return {
    id,
    seedId: `${SEED_ID_PREFIX}${id}`,
    name,
    role,
    growMs: minutes * MINUTE_MS,
    unlockLevel,
    seedPrice,
    sellPrice,
    units,
    xp,
    water,
    climate: climateOf(id),
    stages: STAGES[id] ?? [],
  }
}

/** The ladder's own crops: they alone set the pace of XP and income (side work, cooking, ore prices, the sims' marks). */
export const STEADY_CROPS: readonly CropSheet[] = LADDER.map(([id, name, ...numbers]) =>
  cropSheet([id, name, CROP_ROLE.steady, ...numbers]),
)

/** Every crop, in the order players get them: by Nível, then the quicker first. */
export const CROPS: readonly CropSheet[] = [...STEADY_CROPS, ...ROLE_CROPS.map(cropSheet)].sort(
  (a, b) => a.unlockLevel - b.unlockLevel || a.growMs - b.growMs,
)
