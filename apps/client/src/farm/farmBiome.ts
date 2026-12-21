import { GROUND_TERRAIN, tileToWorld, vec2, type Ground } from '@ff2/shared'
import type Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { DEPTH } from '../constants/depth'
import type { GroundLayer } from '../world/GroundLayer'

const PALETTE = {
  campo: { ground: 0xffefc9, foliage: 0xffedbe },
  serra: { ground: 0xc0dbff, foliage: 0xbddeea },
  mata: { ground: 0xafd6cd, foliage: 0x9cd7b2 },
} as const
type Land = keyof typeof PALETTE

/** Deterministic clumps. They use no simulation rolls, collision cells or ids. */
function noise(u: number, v: number) {
  const a = Math.sin(u * 12.9898 + v * 78.233) * 43758.545
  return a - Math.floor(a)
}

function detail(biome: Land, q: number): [string, number] {
  switch (biome) {
    case 'serra':
      return [q < 0.5 ? 'pedrinhas_trio' : q < 0.8 ? 'pedrinhas_dupla' : 'pedrinhas_m', 0xbfdcff]
    case 'campo':
      return [q < 0.5 ? 'tufo_capim' : q < 0.8 ? 'tufo_g' : 'tufo_p', q < 0.6 ? 0xffd779 : 0xfff4bd]
    case 'mata':
      return [q < 0.5 ? 'tufo_g' : q < 0.8 ? 'tufo_m' : 'tufo_flor', q < 0.8 ? 0x89d696 : 0xecad60]
  }
}

export function farmClumps(ground: Ground, biome: Land) {
  const used = new Uint8Array(ground.width * ground.height)
  const clumps = []
  for (let v = 0; v < ground.height; v++)
    for (let u = 0; u < ground.width; u++) {
      // Leave the common field and every step of its fence clear.
      if (ground.terrainOf(u, v) !== GROUND_TERRAIN.grass || (u >= 16 && u <= 25 && v >= 15 && v <= 24)) continue
      const edge = u < 5 || u >= ground.width - 5 || v < 5 || v >= ground.height - 5
      const shore = u >= 5 && u < 9 && v >= 16
      const margin = edge || shore
      const rate = biome === 'serra' ? (margin ? 0.23 : 0.018) : margin ? (biome === 'mata' ? 0.34 : 0.29) : 0.04
      if (noise(u, v) > rate) continue
      const at = v * ground.width + u
      if (biome === 'serra') {
        // One clear cell between pebble groups. Only the previous row and the left neighbour have been drawn.
        const above = at - ground.width
        if ((u > 0 && (used[at - 1] || used[above - 1])) || used[above] || (u + 1 < ground.width && used[above + 1]))
          continue
        used[at] = 1
      }
      const count = 2 + Math.floor(noise(v, u + 5) * (biome === 'serra' ? 2 : 4))
      for (let i = 0; i < count; i++) {
        const x = u + 0.1 + noise(u + i, v) * 0.8,
          y = v + 0.1 + noise(v + i, u) * 0.8
        const [frame, tint] = detail(biome, noise(u - 4 * i, v + 7))
        clumps.push({ x, y, frame, tint })
      }
    }
  return clumps
}

/** Use the room's host biome, including when visiting from a farm with a different map. */
export function dressFarm(
  scene: Phaser.Scene,
  biome: string,
  ground: Ground,
  layer: GroundLayer,
  images: Phaser.GameObjects.Image[],
) {
  if (biome !== 'campo' && biome !== 'mata' && biome !== 'serra') return
  const palette = PALETTE[biome]
  layer.tintLand(palette.ground)
  for (const image of images) {
    if (/^(arvore|pinheiro|arbusto|mato|tufo)/.test(image.name)) image.setTint(palette.foliage)
    if (biome === 'serra' && image.name.startsWith('rocha')) image.setTint(0xb4d8ff)
    if (biome === 'serra' && image.name === 'rochedo') image.setTint(0xc3dbff)
  }
  const foot = vec2()
  for (const { x, y, frame, tint } of farmClumps(ground, biome)) {
    tileToWorld(x, y, foot)
    const image = scene.add
      .image(Math.round(foot.x), Math.round(foot.y), PIECES_ATLAS_KEY, frame)
      .setDepth(DEPTH.flatPieces)
      .setTint(tint)
    layer.addDetail(Math.floor(x), Math.floor(y), image)
  }
}
