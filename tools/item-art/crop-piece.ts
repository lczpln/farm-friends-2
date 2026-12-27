/** Crop pieces (art/pieces/<id>.json) from compact stage drawings, in the format of milho.json. */
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { type JsonValue, pyJson } from '../lib/pyJson'
import { ART_DIR, ART_PIXEL, JSON_INDENT } from '../lib/paths'
import { blow } from './painter'

/** Shared legend entries: letters keep one meaning across every crop. */
export const BASE: ReadonlyMap<string, string> = new Map([
  ['H', '@grama+2'],
  ['L', '@grama+1'],
  ['l', '@grama'],
  ['g', '@grama-1'],
  ['m', '@folha+1'],
  ['d', '@folha'],
  ['D', '@folha-2'],
  ['t', '@terra-arada+2'],
  ['u', '@terra-arada-2'],
])
export const MOUND = ['.ttutt.', 'uuuuuuu']
const DEFAULT_SHADE = 0.2
/** Screen px a drawing goes down for each unit its `at` goes down: the iso camera looks from 30 degrees up. */
const ISO_HEIGHT = Math.cos(Math.PI / 6)
/** Where a drawing's bottom middle stands, so `below` art px of it lie under the plant's foot. */
const drawingAt = (below: number): number[] => [0, below ? -Math.round((below * ART_PIXEL) / ISO_HEIGHT) : 0, 0]

export interface StageOptions {
  /** the legend is the stage's own (no BASE letters) */
  own?: boolean
  outline?: boolean
  shade?: number
  /** a layer behind the drawing with no outline, the same size as it: a ripe root crop's raised soil, bristles too fine
   *  for a line round them */
  behind?: Pick<Drawing, 'rows' | 'legend'>
  /** art px of the drawing that lie below the plant's foot (none by default) */
  below?: number
}
interface Drawing {
  rows: readonly string[]
  legend: Legend
}
export type Legend = ReadonlyMap<string, string> | Readonly<Record<string, string>>
/** key, label, rows, extra legend, options */
export type Stage = readonly [
  key: string,
  label: string,
  rows: readonly string[],
  legend: Legend,
  options?: StageOptions,
]
/** A style measure the crop strays from on purpose, with the reason the checks print (atelier's `accept`). */
export interface Accept {
  axis: string
  why: string
}
/** id, label, note, stages, accepted measures */
export type CropPiece = readonly [
  id: string,
  label: string,
  note: string,
  stages: readonly Stage[],
  accept?: readonly Accept[],
]

const entriesOf = (legend: Legend): [string, string][] =>
  legend instanceof Map ? [...legend.entries()] : Object.entries(legend as Record<string, string>)

function checkRows(cid: string, sid: string, rows: readonly string[]): void {
  const w = rows[0]!.length
  rows.forEach((r, i) => {
    if (r.length !== w) throw new Error(`${cid} ${sid}: row ${i} is ${r.length} wide, expected ${w}: '${r}'`)
  })
}

/** The part behind a stage's plant: shown with it, not outlined. */
function partBehind(plant: ReadonlyMap<string, JsonValue>, drawing: Drawing, at: number[], shade: number): JsonValue {
  return new Map<string, JsonValue>([
    ['id', `${String(plant.get('id'))}-atras`],
    ['if', plant.get('if')!],
    ['relief', false],
    ['outline', false],
    ['pixels', { at, shade, legend: new Map(entriesOf(drawing.legend)), rows: [...drawing.rows] }],
  ])
}

/** The piece's JSON: one drawn part per stage, picked by the "fase" select. */
export function piece(
  cid: string,
  label: string,
  note: string,
  stages: readonly Stage[],
  accept: readonly Accept[] = [],
  shade = DEFAULT_SHADE,
) {
  const options: JsonValue[] = []
  const presets = new Map<string, JsonValue>()
  const parts: JsonValue[] = []
  stages.forEach(([key, stageLabel, stageRows, legend, opts = {}], i) => {
    // rows typed by hand in BASE letters (the seed mound) are at one drawing px each: laid on the art grid here; a
    // painted stage (opts.own) is already in art px
    const drawn = opts.own ? stageRows : blow(stageRows)
    const width = Math.max(...drawn.map((r) => r.length))
    const rows = drawn.map((r) => r.padEnd(width, '.'))
    checkRows(cid, key, rows)
    options.push([String(i), stageLabel])
    presets.set(stageLabel, { fase: String(i) })
    const used = new Set([...rows.join('')].filter((c) => c !== '.'))
    const merged = new Map(opts.own ? entriesOf(legend) : [...BASE, ...entriesOf(legend)])
    const leg = new Map([...merged].filter(([k]) => used.has(k)))
    const missing = [...used].filter((c) => !leg.has(c))
    if (missing.length) throw new Error(`${cid} ${key}: no legend for ${missing.join(', ')}`)
    const part = new Map<string, JsonValue>([
      ['id', `${cid}-${i}`],
      ['if', `$fase == ${i}`],
      ['relief', false],
    ])
    if (opts.outline === false) part.set('outline', false)
    const at = drawingAt(opts.below ?? 0)
    if (opts.behind) parts.push(partBehind(part, opts.behind, at, opts.shade ?? shade))
    part.set('pixels', { at, shade: opts.shade ?? shade, legend: leg, rows })
    parts.push(part)
  })
  return {
    id: cid,
    label,
    note,
    ...(accept.length ? { accept: accept.map((a) => ({ axis: a.axis, why: a.why })) } : {}),
    footprint: false,
    outline: { place: 'outside' },
    groups: [
      {
        id: 'fase',
        label: 'Fase',
        params: [{ id: 'fase', label: 'Fase', type: 'select', options, default: String(stages.length - 1) }],
      },
    ],
    defaults: {},
    presets,
    parts,
  }
}

/** id, label, note, the one drawing: a small thing drawn by hand at one stage, not a crop (a planted tree's mound). */
export type DrawnPiece = readonly [id: string, label: string, note: string, drawing: Stage]

/** A drawn piece's JSON: a crop piece's outline and shading, one part and no parameters. */
export function drawnPiece(id: string, label: string, note: string, [key, , rows, legend, opts = {}]: Stage) {
  const drawn = opts.own ? rows : blow(rows)
  checkRows(id, key, drawn)
  return {
    id,
    label,
    note,
    footprint: false,
    outline: { place: 'outside' },
    parts: [
      {
        id: `${id}-${key}`,
        relief: false,
        pixels: { at: [0, 0, 0], shade: opts.shade ?? DEFAULT_SHADE, legend: new Map(entriesOf(legend)), rows: drawn },
      },
    ],
  }
}

export function writeDrawnPiece(...args: DrawnPiece): string {
  const path = join(ART_DIR, 'pieces', `${args[0]}.json`)
  writeFileSync(path, pyJson(drawnPiece(...args), JSON_INDENT) + '\n')
  return path
}

export function writePiece(...args: CropPiece): string {
  const path = join(ART_DIR, 'pieces', `${args[0]}.json`)
  writeFileSync(path, pyJson(piece(...args), JSON_INDENT) + '\n')
  return path
}

export function seedStage(): Stage {
  return ['semente', 'Semente', MOUND, {}, { outline: false }]
}
