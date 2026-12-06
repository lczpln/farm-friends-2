/**
 * Lay rendered scenes together (all drawn by `mlab scene art <id>`).
 *
 * Landscape test:  hud-compose.ts --world mundo.png --hud hud.png --out tela.png
 * Portrait test:   hud-compose.ts --ground chao.png --things coisas.png --world-pixel 6 --edge 140 --hud hud.png --out tela.png
 *
 * --world-pixel is how many screen px one world art px takes (the camera zoom; the HUD stays at ART_PIXEL). The world
 * scenes are rendered at ART_PIXEL, read back as art px and drawn again at that size, so every art px stays a square.
 * --edge is where the map's north-west edge crosses x = 0, in world art px: the iso edge rises 1 px per 2 px to the
 * right (y = edge - x / 2), and the ground above it is the void past the map (black). Things are laid over the void,
 * as the game draws them.
 */
import { parseArgs } from 'node:util'
import { usage } from './lib/cli'
import { type Rgba, RgbaImage } from './lib/image'
import { ART_PIXEL } from './lib/scene'

const USAGE =
  'tsx tools/hud-compose.ts (--world w.png | --ground g.png [--things t.png]) [--world-pixel 6] [--edge 140] --hud h.png --out o.png'
const VOID: Rgba = [0, 0, 0, 255]
const EDGE_SLOPE = 0.5 // iso 2:1

/** A world scene redrawn at `worldPixel` screen px per art px. */
function zoomed(path: string, worldPixel: number): RgbaImage {
  const im = RgbaImage.read(path)
  if (worldPixel === ART_PIXEL) return im
  const art = im.resized(Math.floor(im.width / ART_PIXEL), Math.floor(im.height / ART_PIXEL))
  return art.resized(art.width * worldPixel, art.height * worldPixel)
}

/** Paint the ground above the map's north-west edge black, in whole world art pixels. */
function cutMapEdge(ground: RgbaImage, edge: number, cell: number): void {
  for (let row = 0; row < Math.floor(ground.height / cell); row++) {
    for (let col = 0; col < Math.floor(ground.width / cell); col++) {
      if (row + 0.5 >= edge - (col + 0.5) * EDGE_SLOPE) continue
      for (let y = row * cell; y < (row + 1) * cell; y++) {
        for (let x = col * cell; x < (col + 1) * cell; x++) ground.set(x, y, VOID)
      }
    }
  }
}

function main(): void {
  const { values: a } = parseArgs({
    options: {
      world: { type: 'string' },
      ground: { type: 'string' },
      things: { type: 'string' },
      'world-pixel': { type: 'string', default: String(ART_PIXEL) },
      edge: { type: 'string' },
      hud: { type: 'string' },
      out: { type: 'string' },
    },
  })
  const worldPath = a.world ?? a.ground
  if (!worldPath || !a.hud || !a.out) usage(USAGE)
  const worldPixel = Number(a['world-pixel'])
  const base = zoomed(worldPath, worldPixel)
  if (a.edge !== undefined) cutMapEdge(base, Number(a.edge), worldPixel)
  if (a.things) base.paste(zoomed(a.things, worldPixel), 0, 0)
  base.paste(RgbaImage.read(a.hud), 0, 0)
  base.write(a.out, { opaque: true })
  console.log(a.out)
}

main()
