/**
 * Lays the same assets from two shot folders (shots.ts) side by side, at the same screen size: a row "atual" over a
 * row "2x" for each asset, labelled in the project's pixel face.
 * Usage: pnpm exec tsx tools/density-test/pair.ts <mlab.mjs> <dir atual> <dir 2x> <out.png> <name,...|prefix*>
 *   [--zoom 2] [--cols 10]
 */
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { Atelier } from '../lib/atelier'
import { isMain, scriptArgs, usage } from '../lib/cli'
import { RgbaImage, type Rgba } from '../lib/image'
import { ART_DIR } from '../lib/paths'

const BACKGROUND: Rgba = [236, 232, 222, 255]
const INK = '#3c281e'
/** Space between cells and around the sheet, and the room for the row names on the left (screen px). */
const GAP = 16
const ROW_NAME_WIDTH = 70
const LABEL_HEIGHT = 18
/** Screen px per dot of the labels. */
const LABEL_SCALE = 2
const LABEL_MAX_CHARS = 22
const ROW_NAMES = ['atual', '2x'] as const

interface Options {
  zoom: number
  cols: number
}

/** The shot names a selection names: names as given, or every shot of the first folder that starts with "<prefix>*". */
function namesOf(dir: string, selection: string): string[] {
  return selection.split(',').flatMap((s) =>
    s.endsWith('*')
      ? readdirSync(dir)
          .filter((f) => f.startsWith(s.slice(0, -1)) && f.endsWith('.png'))
          .map((f) => f.slice(0, -'.png'.length))
          .sort()
      : [s],
  )
}

function load(dir: string, name: string, zoom: number): RgbaImage | null {
  const path = join(dir, `${name}.png`)
  if (!existsSync(path)) return null
  const im = RgbaImage.read(path)
  return zoom > 1 ? im.resized(im.width * zoom, im.height * zoom) : im
}

export async function pair(mlab: string, dirs: readonly [string, string], out: string, selection: string, o: Options) {
  const pairs = namesOf(dirs[0], selection)
    .map((n) => [n, load(dirs[0], n, o.zoom), load(dirs[1], n, o.zoom)] as const)
    .filter((p): p is readonly [string, RgbaImage, RgbaImage] => !!p[1] && !!p[2])
  if (!pairs.length) usage('pair.ts: no shot is in both folders')
  const label = await new Atelier(mlab, ART_DIR).labeller(LABEL_SCALE, INK)
  const topHeight = Math.max(...pairs.map((p) => p[1].height))
  const bottomHeight = Math.max(...pairs.map((p) => p[2].height))
  const cellW = Math.max(...pairs.map((p) => Math.max(p[1].width, p[2].width))) + GAP
  const cellH = topHeight + bottomHeight + 2 * LABEL_HEIGHT + GAP
  const cols = Math.min(o.cols, pairs.length)
  const rows = Math.ceil(pairs.length / cols)
  const sheet = RgbaImage.filled(cols * cellW + GAP + ROW_NAME_WIDTH, rows * cellH + GAP, BACKGROUND)
  pairs.forEach(([name, top, bottom], k) => {
    const x = ROW_NAME_WIDTH + (k % cols) * cellW
    const y = GAP / 2 + Math.floor(k / cols) * cellH
    sheet.paste(label(name.split('_').slice(1).join('_').slice(0, LABEL_MAX_CHARS) || name), x, y)
    sheet.paste(top, x, y + LABEL_HEIGHT + topHeight - top.height)
    const y2 = y + LABEL_HEIGHT + topHeight + LABEL_HEIGHT
    sheet.paste(bottom, x, y2)
    if (k % cols === 0) {
      sheet.paste(label(ROW_NAMES[0]), GAP, y + LABEL_HEIGHT + Math.floor(topHeight / 2))
      sheet.paste(label(ROW_NAMES[1]), GAP, y2)
    }
  })
  sheet.write(out)
  console.log(out, sheet.width, sheet.height)
}

if (isMain(import.meta.url)) {
  const args = scriptArgs()
  const option = (key: string, fallback: number): number => {
    const i = args.indexOf(key)
    if (i < 0) return fallback
    const value = Number(args[i + 1])
    args.splice(i, 2)
    return value
  }
  const o = { zoom: option('--zoom', 1), cols: option('--cols', 10) }
  const [mlab, atual, twice, out, selection] = args
  if (!mlab || !atual || !twice || !out || !selection)
    usage('pair.ts <mlab.mjs> <dir atual> <dir 2x> <out.png> <names>')
  await pair(mlab, [atual, twice], out, selection, o)
}
