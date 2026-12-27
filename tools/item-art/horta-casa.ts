/**
 * Mature crops planted in an iso garden in front of casa-pedra, at game scale (zoom 1), to judge them beside the house:
 * the crops named, or the set below.
 */
import { Atelier } from '../lib/atelier'
import { scriptArgs, usage } from '../lib/cli'
import { GRASS, TILE_H, TILE_W, plot } from '../lib/garden'
import { RgbaImage } from '../lib/image'
import { ART_PIXEL } from '../lib/scene'

const USAGE = 'tsx tools/item-art/horta-casa.ts <mlab.mjs> <project dir> <out.png> [crop,crop]'
const ZOOM = 1
const SHEET: readonly [number, number] = [1400, 900]
const HOUSE_FOOT = [360, 470] as const
const BARREL_FOOT = [560, 560] as const
const GARDEN_ORIGIN = [800, 330] as const
const GARDEN_COLUMNS = 6
/** The ripe stage's label in every crop but the first ones named in the feminine. */
const RIPE = 'Maduro'
const CROPS: readonly (readonly [string, string])[] = [
  ['rabanete', 'Maduro'],
  ['alface', 'Maduro'],
  ['feijao', 'Maduro'],
  ['couve', 'Maduro'],
  ['melancia', 'Maduro'],
  ['cenoura', 'Maduro'],
  ['amendoim', 'Maduro'],
  ['girassol', 'Maduro'],
  ['abobora', 'Maduro'],
  ['batata', 'Maduro'],
  ['morango', 'Maduro'],
  ['batata-doce', 'Maduro'],
  ['mandioca', 'Madura'],
  ['cana', 'Madura'],
  ['cafe', 'Maduro'],
  ['milho', 'Maduro'],
  ['tomate', 'Maduro'],
  ['girassol', 'Botão'],
  ['milho-pipoca', 'Maduro'],
  ['cebola', 'Maduro'],
  ['algodao', 'Maduro'],
]

function main(): void {
  const [mlab, project, out, named] = scriptArgs()
  if (!mlab || !project || !out) usage(USAGE)
  const atelier = new Atelier(mlab, project)
  const sheet = RgbaImage.filled(...SHEET, GRASS)
  const stand = (piece: string, [x, y]: readonly [number, number], preset?: string): void => {
    const r = atelier.piece(piece, ZOOM, preset)
    if (r) sheet.paste(r.image, x - r.pivot[0], y - r.pivot[1])
  }
  stand('casa-pedra', HOUSE_FOOT)
  const scale = ART_PIXEL * ZOOM
  const tw = TILE_W * scale
  const th = TILE_H * scale
  const crops = named?.split(',').map((id) => [id, RIPE] as const) ?? CROPS
  const cells = crops.map(([piece, preset], i) => {
    const col = i % GARDEN_COLUMNS
    const row = Math.floor(i / GARDEN_COLUMNS)
    const cx = GARDEN_ORIGIN[0] + Math.floor(((col - row) * tw) / 2)
    const cy = GARDEN_ORIGIN[1] + Math.floor(((col + row) * th) / 2)
    plot(sheet, cx, cy, scale)
    return { cx, cy, piece, preset }
  })
  // back to front, as the game sorts by depth
  cells.sort((a, b) => a.cy - b.cy || a.cx - b.cx || a.piece.localeCompare(b.piece))
  for (const { cx, cy, piece, preset } of cells) stand(piece, [cx, cy], preset)
  stand('barril', BARREL_FOOT)
  sheet.write(out)
  console.log(out)
}

main()
