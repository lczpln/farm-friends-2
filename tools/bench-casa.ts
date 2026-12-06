/**
 * Fixed benchmark in the house's style (Lucas's target: a farm game in the casa-pedra house's pixel style).
 *
 * Row 1: the reference house (scaled to the project's art pixel), casa-pedra and casa as the engine draws them now.
 * Row 2: the same 7 farm props every round, at true relative size, standing on one ground line, so the set can be
 * judged against the house. --suffix s renders <id>-s if present.
 * --chars a,b adds row 3: those characters (idle front, 3/4 and back, two walk frames) at the same scale, beside the
 * door; a character dressed in items of art/wear/: homem/botas+calca+camisa.
 */
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { Atelier } from './lib/atelier'
import { type Rgba, RgbaImage, stackRows } from './lib/image'
import { ART_DENSITY, REPO_ROOT } from './lib/paths'
import { ART_PIXEL } from './lib/scene'
import { usage } from './lib/cli'

const USAGE =
  'tsx tools/bench-casa.ts <mlab.mjs> <project dir> <out.png> [--zoom 2] [--suffix s] [--chars a,b/wear+wear]'
const PROPS = ['barril', 'caixote', 'poco', 'cerca', 'arvore', 'pinheiro', 'arbusto']
const BG: Rgba = [236, 232, 222, 255]
const INK = '@contorno'
const GAP = 24 // px between cells
const LABEL_ROOM = 22 // px above the tallest cell for its label
const LABEL_DOT = 2 // screen px per dot of the label face, at any zoom
const FOOT = 2 // px below the ground line
// The reference house (ref/casa.png): where it sits in the picture and how many screen px it draws per art px.
const REF_BOX = [480, 160, 900, 612] as const
const REF_PIXEL = 2.87
/** The reference is drawn at density 1: one of its art px spans ART_DENSITY of ours. */
const REF_ART_PX = ART_DENSITY

type Cell = readonly [string, RgbaImage]

/** Pictures side by side, standing on one ground line, each with its label above. */
function strip(cells: readonly Cell[], label: (text: string) => RgbaImage): RgbaImage {
  const h = Math.max(...cells.map(([, p]) => p.height)) + LABEL_ROOM
  const w = cells.reduce((sum, [, p]) => sum + p.width, 0) + GAP * (cells.length + 1)
  const im = RgbaImage.filled(w, h, BG)
  let x = GAP
  for (const [text, p] of cells) {
    im.paste(p, x, h - p.height - FOOT)
    im.paste(label(text), x, FOOT)
    x += p.width + GAP
  }
  return im
}

function present<T>(cells: readonly (readonly [string, T | null])[]): (readonly [string, T])[] {
  return cells.filter((c): c is readonly [string, T] => c[1] !== null)
}

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { zoom: { type: 'string', default: '2' }, suffix: { type: 'string' }, chars: { type: 'string' } },
  })
  const [mlab, project, out] = positionals
  if (!mlab || !project || !out) usage(USAGE)
  const zoom = Number(values.zoom)
  const atelier = new Atelier(mlab, project)
  const label = await atelier.labeller(LABEL_DOT, INK)
  const piece = (id: string): RgbaImage | null => {
    const suffixed = values.suffix ? `${id}-${values.suffix}` : null
    const use = suffixed && existsSync(join(project, 'pieces', `${suffixed}.json`)) ? suffixed : id
    return atelier.piece(use, zoom)?.image ?? null
  }

  const k = (ART_PIXEL * REF_ART_PX * zoom) / REF_PIXEL
  const refFull = RgbaImage.read(join(REPO_ROOT, 'ref', 'casa.png')).crop(...REF_BOX)
  const ref = refFull.resized(Math.round(refFull.width * k), Math.round(refFull.height * k))
  const rows = [
    strip(
      present([
        ['ref (casa)', ref],
        ['casa-pedra', piece('casa-pedra')],
        ['casa', piece('casa')],
      ]),
      label,
    ),
    strip(present(PROPS.map((id) => [id, piece(id)] as const)), label),
  ]
  const chars = (values.chars ?? '').split(',').filter(Boolean)
  if (chars.length) {
    const people = chars.map((spec) => {
      const [id = '', wear = ''] = spec.split('/')
      return [id, atelier.character(id, zoom, wear.split('+').filter(Boolean))] as const
    })
    rows.push(strip(present([['casa-pedra', piece('casa-pedra')], ...people]), label))
  }
  const sheet = stackRows(rows, BG)
  sheet.write(out)
  console.log(out, [sheet.width, sheet.height])
}

await main()
