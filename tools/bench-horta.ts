/**
 * Bench for crops: every growth stage of each crop on a plot tile, in a row per crop, at true relative size.
 * Each stage stands with its pivot on the middle of an iso plot tile, the way the game places it.
 * The barrel (16x20 art px) heads the first row as a size reference beside the house's props.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { Atelier, type Rendered } from './lib/atelier'
import { usage } from './lib/cli'
import { GRASS, TILE_H, TILE_W, plot } from './lib/garden'
import { RgbaImage, stackRows } from './lib/image'
import { ART_PIXEL } from './lib/scene'

const USAGE = 'tsx tools/bench-horta.ts <mlab.mjs> <project dir> <out.png> <crop,crop,...> [--zoom 2] [--wet]'
const SIZE_REFERENCE = 'barril'
const INK = '@contorno'
const LABEL_DOT = 2 // screen px per dot of the label face
const LABEL_ROOM = 18 // px above the tallest stage for its label
const BELOW = 6 // px under the lowest stage
const CELL_GAP = 12 // px between cells
const EDGE = 6 // px left of the first cell
const LABEL_INSET = 4

interface PieceFile {
  readonly label: string
  readonly presets?: Record<string, unknown>
}

interface Cell extends Rendered {
  readonly name: string
}

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { zoom: { type: 'string', default: '2' }, wet: { type: 'boolean', default: false } },
  })
  const [mlab, project, out, cropList] = positionals
  if (!mlab || !project || !out || !cropList) usage(USAGE)
  const zoom = Number(values.zoom)
  const scale = ART_PIXEL * zoom
  const crops = cropList.split(',').filter(Boolean)
  const atelier = new Atelier(mlab, project)
  const label = await atelier.labeller(LABEL_DOT, INK)
  const cellOf = (name: string, piece: string, preset?: string): Cell | null => {
    const r = atelier.piece(piece, zoom, preset)
    return r && { name, ...r }
  }

  const rows = crops.map((crop, row) => {
    const data = JSON.parse(readFileSync(join(project, 'pieces', `${crop}.json`), 'utf8')) as PieceFile
    const stages = Object.keys(data.presets ?? {}).map((name) => cellOf(name, crop, name))
    const all = row === 0 ? [cellOf(SIZE_REFERENCE, SIZE_REFERENCE), ...stages] : stages
    const cells = all.filter((c): c is Cell => c !== null)
    const up = Math.max(...cells.map((c) => c.pivot[1])) + LABEL_ROOM
    const down = Math.max(Math.floor((TILE_H * scale) / 2), ...cells.map((c) => c.image.height - c.pivot[1])) + BELOW
    const step = TILE_W * scale + CELL_GAP
    const im = RgbaImage.filled(step * cells.length + 2 * EDGE, up + down, GRASS)
    cells.forEach((c, i) => {
      const cx = EDGE + step * i + Math.floor(step / 2)
      const isCrop = c.name !== SIZE_REFERENCE
      if (isCrop) plot(im, cx, up, scale, values.wet)
      im.paste(c.image, cx - c.pivot[0], up - c.pivot[1])
      im.paste(label(`${isCrop ? data.label : ''} ${c.name}`.trim()), cx - Math.floor(step / 2) + LABEL_INSET, 2)
    })
    return im
  })
  const sheet = stackRows(rows, GRASS)
  sheet.write(out)
  console.log(out, [sheet.width, sheet.height])
}

await main()
