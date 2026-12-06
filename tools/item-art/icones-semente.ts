import type { Icon } from './icons-build'
import { Canvas } from './painter'

/**
 * Seed packets: one paper packet for every crop, the crop's little picture on its face (16 px cells).
 */
const PACKET = [
  '##########',
  '##########',
  '##########',
  '##########',
  '##########',
  '##########',
  '##########',
  '##########',
  '##########',
  '.########.',
]
const FOLD = ['##########', '.#.#.#.#.#']
const BAND = ['##########']
// little pictures, (stamp rows, family, base) layered; drawn on the packet's face (7x7 at most)
/** stamp rows, family, base */
type Layer = readonly [rows: readonly string[], family: string, base: number]
const MINI: Readonly<Record<string, readonly Layer[]>> = {
  rabanete: [
    [['.#.#.', '..#..'], 'grama', 0],
    [['.###.', '#####', '#####', '.###.', '..#..'], 'rabanete', 0],
  ],
  alface: [[['.#.#.', '#####', '#####', '#####', '.###.'], 'grama', 0]],
  feijao: [
    [['.##..', '####.', '.##..'], 'capacho', 1],
    [['..###', '.####', '..##.'], 'madeira-escura', 1],
  ],
  couve: [[['..###', '.####', '#####', '####.', '#....'], 'couve', 0]],
  melancia: [[['.#####.', '#######', '#######', '.#####.'], 'pinho', 1]],
  cenoura: [
    [['...#.#', '....#.'], 'grama', 0],
    [['..###', '.###.', '###..', '#....'], 'laranja', 0],
  ],
  amendoim: [[['.##', '###', '.#.', '###', '.##'], 'palha', 0]],
  girassol: [
    [['.###.', '#####', '#####', '#####', '.###.'], 'milho', 0],
    [['.#.', '###', '.#.'], 'madeira-escura', 0],
  ],
  milho: [
    [['.##.', '####', '####', '####', '.##.'], 'milho', 0],
    [['#..#', '#..#', '.##.'], 'grama', 0],
  ],
  abobora: [[['..#..', '.###.', '#####', '#####', '.###.'], 'laranja', 0]],
  batata: [[['.###.', '#####', '#####', '.###.'], 'terra', 1]],
  tomate: [[['.#.#.', '.###.', '#####', '#####', '.###.'], 'fruta', 0]],
  morango: [[['#.#.#', '#####', '.###.', '..#..'], 'fruta', 0]],
  'batata-doce': [[['...##', '.####', '####.', '##...'], 'rabanete', -1]],
  mandioca: [[['...##', '..###', '.###.', '###..', '#....'], 'madeira-escura', 1]],
  cana: [[['#.#', '#.#', '#.#', '#.#', '#.#'], 'grama', 0]],
  cafe: [[['.#..', '###.', '.#.#', '..##', '...#'], 'fruta', 0]],
}
// details over the little picture: (x, y, family, tone) on the 7x7 face
/** x, y, family, tone */
type Fleck = readonly [x: number, y: number, family: string, tone: number]
const DOTS: Readonly<Record<string, readonly Fleck[]>> = {
  melancia: [
    [1, 1, 'grama', 0],
    [3, 1, 'grama', 0],
    [5, 1, 'grama', 0],
    [2, 2, 'grama', 0],
    [4, 2, 'grama', 0],
  ],
  girassol: [[1, 0, 'milho', 1]],
  morango: [
    [1, 1, 'milho', 1],
    [3, 2, 'milho', 1],
  ],
  abobora: [
    [1, 3, 'laranja', -2],
    [3, 3, 'laranja', -2],
    [2, 0, 'grama', -1],
  ],
  batata: [
    [1, 1, 'terra', -2],
    [3, 2, 'terra', -2],
  ],
  tomate: [
    [1, 0, 'grama', 0],
    [2, 1, 'grama', 0],
    [3, 0, 'grama', 0],
  ],
  cana: [
    [0, 2, 'palha', 0],
    [2, 2, 'palha', 0],
  ],
  mandioca: [[4, 0, 'algodao', 0]],
}
const LABEL: Readonly<Record<string, string>> = {
  rabanete: 'Rabanete',
  alface: 'Alface',
  feijao: 'Feijão',
  couve: 'Couve',
  melancia: 'Melancia',
  cenoura: 'Cenoura',
  amendoim: 'Amendoim',
  girassol: 'Girassol',
  milho: 'Milho',
  abobora: 'Abóbora',
  batata: 'Batata',
  tomate: 'Tomate',
  morango: 'Morango',
  'batata-doce': 'Batata-doce',
  mandioca: 'Mandioca',
  cana: 'Cana',
  cafe: 'Café',
}
// what is planted: seeds, or a cutting (maniva, tolete) or seedling (muda) for some crops
const KIND: Readonly<Record<string, string>> = {
  mandioca: 'Maniva de',
  cana: 'Tolete de',
  morango: 'Muda de',
  batata: 'Batata-semente de',
  'batata-doce': 'Rama de',
  cafe: 'Muda de',
}
function packet(crop: string): Canvas {
  const layers = MINI[crop]!
  const c = new Canvas(16, 16)
  const main = layers.at(-1)!
  c.stamp(PACKET, 3, 3, 'algodao', { base: 0, light: 1, dark: 2, shadow: 0, grad: 1 })
  c.stamp(FOLD, 3, 1, 'capacho', { base: 0, light: 1, dark: 1, shadow: 1 })
  c.stamp(BAND, 3, 3, main[1], { base: main[2] - 1, light: 0, dark: 0, shadow: 1 })
  c.stamp(BAND, 3, 12, main[1], { base: main[2] - 1, light: 0, dark: 0, shadow: 0 })
  const w = Math.max(...layers.flatMap(([rows]) => rows.map((r) => r.length)))
  const h = Math.max(...layers.map(([rows]) => rows.length))
  const [ox, oy] = [3 + Math.floor((10 - w) / 2), 5 + Math.floor((7 - h) / 2)]
  for (const [rows, fam, base] of layers) {
    c.stamp(rows, ox, oy, fam, { base: base + 1, light: 1, dark: 1, shadow: 1 })
  }
  for (const [x, y, fam, t] of DOTS[crop] ?? []) {
    c.dot(ox + x, oy + y, fam, t)
  }
  return c
}

export const ICONS: readonly Icon[] = Object.entries(LABEL).map(([k, v]) => [
  `semente-${k}`,
  `${KIND[k] ?? 'Semente de'} ${k !== 'batata' ? v.toLowerCase() : 'batata'}`.replaceAll(
    'Batata-semente de batata',
    'Batata-semente',
  ),
  () => packet(k),
])
