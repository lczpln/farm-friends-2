import { describe, expect, it } from 'vitest'
import { CollisionGrid } from '../collision/CollisionGrid'
import { vec2 } from '../iso/vector'
import { doorAt, doorCentre } from './doors'
import type { GameMap, MapDoor } from './GameMap'

const gate: MapDoor = {
  name: 'porteira',
  targetMap: 'vila',
  targetSpawn: 'da-fazenda',
  area: [vec2(11, 35), vec2(13, 35), vec2(13, 36), vec2(11, 36)],
}
const map: GameMap = {
  widthTiles: 36,
  heightTiles: 36,
  collision: new CollisionGrid(36, 36),
  blockers: [],
  pieces: [],
  spawns: new Map(),
  zones: [],
  doors: [gate],
}

describe('doors', () => {
  it('finds the door a point stands in, and none outside every door', () => {
    expect(doorAt(map, vec2(12, 35.5))).toBe(gate)
    expect(doorAt(map, vec2(12, 33))).toBeUndefined()
  })

  it('puts the walking target in the middle of the door', () => {
    expect(doorCentre(gate)).toEqual(vec2(12, 35.5))
  })
})
