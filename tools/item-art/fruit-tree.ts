/**
 * Fruit trees of the world (art/pieces/<tree>.json): the project's kit tree, sized by growth stage ("fase" presets
 * set the kit's sizes), with flowers and fruit drawn over the crown (addParts, atelier round 47).
 */
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { type JsonValue, pyJson } from '../lib/pyJson'
import { PyRandom } from '../lib/pyRandom'
import { ART_DENSITY, ART_DIR, JSON_INDENT } from '../lib/paths'

/** The look of arvore.json (tuned beside the house), shared by every fruit tree. */
export const LOOK = {
  flare: 1.5,
  roots: 2,
  scale: 7,
  scaleTall: 1.2,
  scaleShape: '1',
  scaleRim: 1,
  scaleDark: 0.5,
  scaleLight: 0.25,
  scaleSun: 0.08,
  scaleTop: 0.6,
  scaleCast: 2,
  scaleGrade: 0.6,
  scaleGlint: 1,
  barkFlat: 1,
  taper: 0.8,
  scaleDome: 2,
  crownRound: 1,
}
/** A fruit tree's crown: a little irregular (atelier's crownIrregular, lobes drawn from the seed). */
const FRUIT_CROWN = { crownIrregular: 0.5, lump: 0.3 }
const STAGE_KEYS = ['crownW', 'crownH', 'trunkH', 'trunkW'] as const
/**
 * The values of a kit given in art px, which grow with the project's density (atelier's KIT_LENGTHS): the sizes
 * below are written at density 1 and laid out at ART_DENSITY when the piece is written.
 */
export const TREE_LENGTHS: readonly string[] = [
  'crownW',
  'crownH',
  'trunkH',
  'trunkW',
  'fork',
  'rootLen',
  'leaf',
  'clump',
  'ridge',
  'scale',
  'scaleCast',
  'scaleGlint',
  'scaleHang',
]
export const FENCE_LENGTHS: readonly string[] = ['gap', 'h', 'postW', 'railH', 'point']
/** "$art" (screen px per art px) of a density-1 length in the project's art px, as atelier's redensity writes it. */
export const ART_UNIT = ART_DENSITY > 1 ? `(${ART_DENSITY} * $art)` : '$art'
const EMPTY = '.'
/** Tries before scatter gives up placing dots. */
const MAX_TRIES = 4000
/** Dots stay inside this share of the ellipse (radius squared). */
const INNER_LIMIT = 0.8
const RIM_INNER = 0.35

/** Sizes of the kit tree at one growth stage (crownW, crownH, trunkH, trunkW, roots...). */
export type TreeSize = Readonly<Record<string, number>>
/** key, label, sizes */
export type TreeStage = readonly [key: string, label: string, size: TreeSize]
/** id, stage indexes where it shows, pixels */
export type Overlay = readonly [id: string, when: readonly number[], pixels: JsonValue]
export type Point = readonly [x: number, y: number]

export interface ScatterOptions {
  /** a dot's side (art px) */
  size?: number
  /** only near the crown's edge */
  rimOnly?: boolean
  /** no dot above this share of the height */
  low?: number
  /** free space between dots (art px) */
  gap?: number
  /** how far out a dot may sit (share of the ellipse's radius, squared) */
  reach?: number
}

/** Dots spread over an ellipse w x h (art px): fruit or flowers on a crown, none touching. */
export function scatter(w: number, h: number, n: number, seed: number, options: ScatterOptions = {}): Point[] {
  const { size = 2, rimOnly = false, low = 0, gap = 2, reach = INNER_LIMIT } = options
  const rnd = new PyRandom(seed)
  const placed: Point[] = []
  for (let tries = 1; placed.length < n && tries <= MAX_TRIES; tries++) {
    const x = rnd.randrange(1, w - size)
    const y = rnd.randrange(1, h - size)
    const dx = (x + size / 2 - w / 2) / (w / 2)
    const dy = (y + size / 2 - h / 2) / (h / 2)
    const r = dx * dx + dy * dy
    if (r > reach || (rimOnly && r < RIM_INNER) || y / h < low) continue
    if (placed.some(([px, py]) => Math.abs(x - px) < size + gap && Math.abs(y - py) < size + gap)) continue
    placed.push([x, y])
  }
  return placed
}

/** Rows of w x h with the motif (list of rows, '.' clear) stamped at each place. */
export function dots(w: number, h: number, placed: readonly Point[], motif: readonly string[]): string[] {
  const cells = Array.from({ length: h }, () => new Array<string>(w).fill(EMPTY))
  for (const [x, y] of placed) {
    motif.forEach((row, j) => {
      ;[...row].forEach((ch, i) => {
        if (ch !== EMPTY && y + j >= 0 && y + j < h && x + i >= 0 && x + i < w) cells[y + j]![x + i] = ch
      })
    })
  }
  return cells.map((r) => r.join(''))
}

/** The kit tree piece with its growth stages and drawn overlays. */
export function tree(
  tid: string,
  label: string,
  note: string,
  colors: Readonly<Record<string, string>>,
  stages: readonly TreeStage[],
  overlays: readonly Overlay[],
) {
  const presets = new Map(stages.map(([, lab, vals], i) => [lab, { fase: i, ...dense(vals, TREE_LENGTHS) }]))
  const adult = stages[stages.length - 1]![2]
  const add = overlays.map(([oid, when, px]) => ({
    id: oid,
    if: when.map((i) => `$fase == ${i}`).join(' || '),
    relief: false,
    pixels: px,
  }))
  const values: Record<string, JsonValue> = { ...LOOK }
  for (const k of STAGE_KEYS) values[k] = adult[k]!
  return withDensity({
    id: tid,
    label,
    note,
    kit: 'tree',
    colors,
    values: { ...dense(values, TREE_LENGTHS), ...FRUIT_CROWN },
    addGroups: [
      {
        id: 'crescimento',
        label: 'Crescimento',
        params: [
          {
            id: 'fase',
            label: 'Fase',
            type: 'select',
            default: stages.length - 1,
            options: stages.map(([, lab], i) => [i, lab]),
          },
        ],
      },
    ],
    presets,
    addParts: add,
    polish: { holes: true },
  })
}

/** A kit's values with its lengths at the project's density. */
export function dense<T extends Readonly<Record<string, JsonValue>>>(values: T, lengths: readonly string[]): T {
  const out: Record<string, JsonValue> = { ...values }
  for (const k of lengths) if (typeof out[k] === 'number') out[k] = (out[k] as number) * ART_DENSITY
  return out as T
}

/** The piece says the density its kit lengths are given at (atelier's kit "density"), above 1. */
export function withDensity<T extends object>(piece: T): T | (T & { density: number }) {
  return ART_DENSITY > 1 ? { ...piece, density: ART_DENSITY } : piece
}

/** Writes a piece JSON the way the trees were always written (no newline at the end). */
export function writeTreePiece(id: string, piece: JsonValue): void {
  writeFileSync(join(ART_DIR, 'pieces', `${id}.json`), pyJson(piece, JSON_INDENT))
}

export function writeTree(...args: Parameters<typeof tree>): void {
  writeTreePiece(args[0], tree(...args))
  console.log(args[0], args[4].length, 'stages')
}

/** Foot of a drawing laid over the crown's front: the crown's bottom, in front of it (screen px via $art). */
export function crownAt(v: TreeSize, lift = 0): JsonValue {
  return [0, `${v.trunkH! + lift} * ${ART_UNIT}`, 0]
}

/** A drawing laid on what the eye sees of the crown (round 24C), its bottom middle at the crown's foot. */
export function onCrown(
  v: TreeSize,
  rows: readonly string[],
  legend: Readonly<Record<string, string>>,
  lift = 2,
  line = true,
): JsonValue {
  return { at: crownAt(v, lift), on: { part: 'copa', face: 'view', cell: 1, line }, legend, rows }
}
