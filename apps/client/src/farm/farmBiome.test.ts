import { readFileSync } from 'node:fs'
import { GroundTileset, GROUND_TERRAIN, readGround, type GroundTilesetData, type TiledMap } from '@ff2/shared'
import { expect, it } from 'vitest'
import { farmClumps } from './farmBiome'

it('leaves a grass tile between the small groups of gravel in Serra (#588)', () => {
  const farm = JSON.parse(readFileSync(new URL('../../../../maps/farm-serra.tmj', import.meta.url), 'utf8')) as TiledMap
  const info = JSON.parse(
    readFileSync(new URL('../../public/assets/atelier/tiles/chao.json', import.meta.url), 'utf8'),
  ) as GroundTilesetData
  const ground = readGround(farm, new GroundTileset(info), [])
  const groups = new Map<number, number>()
  const pebbles = farmClumps(ground, 'serra')
  // Original study scattered 509 sprites. Keep the approved reduction of 50–60%.
  expect(pebbles.length).toBeGreaterThan(203)
  expect(pebbles.length).toBeLessThan(255)
  for (const { x, y } of pebbles) {
    const u = Math.floor(x),
      v = Math.floor(y),
      cell = v * ground.width + u
    expect(ground.terrainOf(u, v)).toBe(GROUND_TERRAIN.grass)
    groups.set(cell, (groups.get(cell) ?? 0) + 1)
  }
  for (const [cell, count] of groups) {
    expect([2, 3]).toContain(count)
    const u = cell % ground.width
    for (const dx of [-1, 0, 1])
      for (const dy of [-1, 0, 1]) {
        if ((!dx && !dy) || u + dx < 0 || u + dx >= ground.width) continue
        expect(groups.has(cell + dx + dy * ground.width)).toBe(false)
      }
  }
})
