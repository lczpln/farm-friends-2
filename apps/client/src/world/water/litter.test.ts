import { readFileSync } from 'node:fs'
import { GROUND_TERRAIN, GroundTileset, readGround, type GroundTilesetData, type TiledMap } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { MORRO_LITTER } from '../../constants/water'

const REPO = new URL('../../../../../', import.meta.url)
const readRepoFile = <T>(file: string): T => JSON.parse(readFileSync(new URL(file, REPO), 'utf8')) as T
/** Room for the piece and the foam parting round it (tiles). */
const ROOM = 0.5

describe('MORRO_LITTER', () => {
  it('lies whole in the stream, never on a bank', () => {
    const tileset = new GroundTileset(
      readRepoFile<GroundTilesetData>('apps/client/public/assets/atelier/tiles/chao.json'),
    )
    const ground = readGround(readRepoFile<TiledMap>('maps/morro.tmj'), tileset, [])
    for (const { frame, at } of MORRO_LITTER) {
      const [u, v] = at
      const around = [
        [u - ROOM, v],
        [u + ROOM, v],
        [u, v - ROOM],
        [u, v + ROOM],
      ] as const
      const terrains = around.map(([x, y]) => ground.terrainOf(Math.floor(x), Math.floor(y)))
      expect(terrains, `${frame} at ${at.join(', ')}`).toEqual(around.map(() => GROUND_TERRAIN.water))
    }
  })
})
