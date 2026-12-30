/**
 * Writes icon files (art/icons/<id>.json) from painter canvases.
 * Usage: pnpm exec tsx tools/item-art/icons-build.ts icones-colheita icones-semente icones-peixe icones-receita icones-extra
 *   icones-interface reacoes
 */
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { isMain, scriptArgs } from '../lib/cli'
import { type JsonValue, pyJson } from '../lib/pyJson'
import { ART_DIR, JSON_INDENT } from '../lib/paths'
import { type Canvas, center, grid } from './painter'

/** The drawing must leave this many art px of the cell free for the outline. */
const OUTLINE_ROOM = 2
const TOOL_NOTE =
  'Tool; the base is the iron tier (the start), the other tiers are linked variants (swap of the metal): bronze, prata, ouro.'

/** id, label, drawing */
export type Icon = readonly [id: string, label: string, draw: () => Canvas]
/** Metal swap per tier: suffix of the label and palette swap (none for the base tier). */
export type ToolTiers = Readonly<
  Record<string, readonly [suffix: string, swap: Readonly<Record<string, string>> | undefined]>
>
/** id, label, drawing, tiers */
export type ToolIcon = readonly [id: string, label: string, draw: () => Canvas, tiers: ToolTiers]
/** id, label, drawing, its linked variants (key -> label and palette swap), the note on the icon */
export type VariantIcon = readonly [
  id: string,
  label: string,
  draw: () => Canvas,
  variants: Readonly<Record<string, readonly [label: string, swap: Readonly<Record<string, string>>]>>,
  note: string,
]
export interface IconModule {
  ICONS: readonly Icon[]
  TOOLS?: readonly ToolIcon[]
  VARIANT_ICONS?: readonly VariantIcon[]
}

export function write(iid: string, label: string, cv: Canvas, note?: string, variants?: JsonValue): string {
  const [rows, legend] = grid(center(cv))
  const data = new Map<string, JsonValue>([
    ['id', iid],
    ['label', label],
    ['outline', { place: 'outside' }],
  ])
  const xs = rows.flatMap((r) => [...r].flatMap((ch, x) => (ch !== '.' ? [x] : [])))
  const ys = rows.flatMap((r, y) => (/[^.]/.test(r) ? [y] : []))
  const w = Math.max(...xs) - Math.min(...xs) + 1
  const h = ys[ys.length - 1]! - ys[0]! + 1
  if (Math.max(w, h) > cv.W - OUTLINE_ROOM)
    console.log(`  ${iid}: drawing ${w}x${h} art px, over ${cv.W - OUTLINE_ROOM}: the line will be cut at the cell`)
  if (note) data.set('note', note)
  data.set('size', cv.W)
  data.set('pixels', { shade: false, legend, rows })
  if (variants) data.set('variants', variants)
  const path = join(ART_DIR, 'icons', `${iid}.json`)
  writeFileSync(path, pyJson(data, JSON_INDENT) + '\n')
  return path
}

const MODULES: Readonly<Record<string, () => Promise<IconModule>>> = {
  'icones-colheita': () => import('./icones-colheita'),
  'icones-semente': () => import('./icones-semente'),
  'icones-peixe': () => import('./icones-peixe'),
  'icones-receita': () => import('./icones-receita'),
  'icones-extra': () => import('./icones-extra'),
  'icones-interface': () => import('./icones-interface'),
  reacoes: () => import('./reacoes'),
}

if (isMain(import.meta.url)) {
  for (const name of scriptArgs()) {
    const load = MODULES[name]
    if (!load) throw new Error(`unknown icon module ${name} (${Object.keys(MODULES).join(', ')})`)
    const m = await load()
    for (const [iid, label, draw] of m.ICONS) write(iid, label, draw())
    for (const [iid, label, draw, tiers] of m.TOOLS ?? []) {
      const variants = new Map<string, JsonValue>()
      for (const [k, [suffix, swap]] of Object.entries(tiers)) {
        if (swap && Object.keys(swap).length) variants.set(k, { label: `${label} ${suffix}`, swap })
      }
      write(iid, label, draw(), TOOL_NOTE, variants.size ? variants : undefined)
    }
    for (const [iid, label, draw, variants, note] of m.VARIANT_ICONS ?? []) {
      const linked = new Map<string, JsonValue>()
      for (const [k, [variantLabel, swap]] of Object.entries(variants))
        linked.set(k, { label: variantLabel, swap: { ...swap } })
      write(iid, label, draw(), note, linked)
    }
    console.log(name, m.ICONS.length, 'icons')
  }
}
