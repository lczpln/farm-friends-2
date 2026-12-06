import { describe, expect, it } from 'vitest'
import { GROUND_TERRAIN } from '../ground/constants'
import { Ground } from '../ground/Ground'
import { GroundTileset } from '../ground/GroundTileset'
import { makeTestTilesetData } from '../ground/testTileset'
import { canTill, canWater, till, water } from './soil'

const tileset = new GroundTileset(makeTestTilesetData(Object.values(GROUND_TERRAIN)))
const grassField = () => new Ground(tileset, 6, 6)

describe('soil work', () => {
  it('tills grass once', () => {
    const ground = grassField()
    expect(canTill(ground, 2, 2)).toBe(true)
    expect(till(ground, 2, 2)).toBe(true)
    expect(ground.terrainOf(2, 2)).toBe(GROUND_TERRAIN.tilled)
    expect(canTill(ground, 2, 2)).toBe(false)
  })

  it('grows a field cell by cell: a border cell beside tilled soil can be tilled', () => {
    const ground = grassField()
    till(ground, 2, 2)
    expect(ground.terrainOf(3, 2)).toBeUndefined()
    expect(till(ground, 3, 2)).toBe(true)
    expect(ground.terrainOf(3, 2)).toBe(GROUND_TERRAIN.tilled)
  })

  it('does not till where three terrains would meet', () => {
    const near = grassField()
    near.setCell(0, 2, GROUND_TERRAIN.path)
    expect(canTill(near, 1, 2)).toBe(false)
  })

  it('waters dry tilled soil only', () => {
    const ground = grassField()
    expect(canWater(ground, 2, 2)).toBe(false)
    till(ground, 2, 2)
    expect(water(ground, 2, 2)).toBe(true)
    expect(ground.isWet(2, 2)).toBe(true)
    expect(canWater(ground, 2, 2)).toBe(false)
  })
})
