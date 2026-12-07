import { MINUTE_MS } from '../constants/time'
import { WATER_NEED, type CropSheet, type WaterNeed } from './types'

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
  ['morango', 'Morango', 360, 24, 1400, 620, 6, 222, high],
  ['batata-doce', 'Batata-doce', 480, 27, 2100, 1400, 4, 279, low],
  ['mandioca', 'Mandioca', 600, 30, 2950, 1550, 5, 334, low],
  ['cana', 'Cana', 720, 33, 3950, 2650, 4, 386, medium],
  ['cafe', 'Café', 1080, 36, 6600, 2200, 8, 534, medium],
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
  mandioca: ['maniva', 'broto', 'jovem', 'crescida', 'madura'],
  cana: ['tolete', 'broto', 'jovem', 'crescida', 'madura'],
  cafe: ['semente', 'muda', 'jovem', 'flor', 'maduro'],
}

/** Seed item ids are the crop id with this prefix (the atelier icons follow it). */
export const SEED_ID_PREFIX = 'semente-'

export const CROPS: readonly CropSheet[] = LADDER.map(
  ([id, name, minutes, unlockLevel, seedPrice, sellPrice, units, xp, water]) => ({
    id,
    seedId: `${SEED_ID_PREFIX}${id}`,
    name,
    growMs: minutes * MINUTE_MS,
    unlockLevel,
    seedPrice,
    sellPrice,
    units,
    xp,
    water,
    stages: STAGES[id] ?? [],
  }),
)
