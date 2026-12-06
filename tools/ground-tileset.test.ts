import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { GROUND_TERRAIN, GroundTileset, type GroundTilesetData } from '@ff2/shared'
import { describe, expect, it } from 'vitest'

const TERRAINS = Object.values(GROUND_TERRAIN)

describe("atelier's exported ground tileset", () => {
  const here = dirname(fileURLToPath(import.meta.url))
  const file = join(here, '../apps/client/public/assets/atelier/tiles/chao.json')
  const data = JSON.parse(readFileSync(file, 'utf8')) as GroundTilesetData
  const chao = new GroundTileset(data)

  it('holds the terrains the rules name', () => {
    for (const terrain of TERRAINS) expect(() => chao.terrainNumber(terrain)).not.toThrow()
  })

  it('has a tile for every pair of terrains at every place of the period block', () => {
    const numbers = TERRAINS.map((terrain) => chao.terrainNumber(terrain))
    for (const a of numbers) {
      for (const b of numbers) {
        for (let mask = 0; mask < 16; mask++) {
          const corners = [0, 1, 2, 3].map((bit) => ((mask >> bit) & 1 ? a : b))
          for (let v = 0; v < chao.period; v++) {
            for (let u = 0; u < chao.period; u++) expect(chao.tileFor(corners, u, v)).toBeGreaterThanOrEqual(0)
          }
        }
      }
    }
  })
})
