import { describe, expect, it } from 'vitest'
import { vec2 } from '../iso/vector'
import type { GameMap } from './GameMap'
import { MAP_ID, MAP_SPAWN } from './mapIds'
import { checkTravel } from './travel'

const gate = {
  name: 'porteira',
  targetMap: MAP_ID.village,
  targetSpawn: MAP_SPAWN.villageFromFarm,
  area: [vec2(10, 10), vec2(12, 10), vec2(12, 11), vec2(10, 11)],
}
const map = { doors: [gate] } as unknown as GameMap
const spawns = (mapId: string, spawn: string) =>
  mapId === MAP_ID.village && spawn === MAP_SPAWN.villageFromFarm ? vec2(29.5, 29.5) : undefined

describe('checkTravel', () => {
  it('lets a player standing in the door through, to the spawn it names', () => {
    expect(checkTravel(map, 'porteira', vec2(11, 10.5), spawns)).toMatchObject({
      mapId: MAP_ID.village,
      position: { x: 29.5, y: 29.5 },
    })
  })

  it('allows a player a step away from the door', () => {
    expect(checkTravel(map, 'porteira', vec2(11, 11.8), spawns)).not.toBeTypeOf('string')
  })

  it('refuses a player far from the door, an unknown door and a door to nowhere', () => {
    expect(checkTravel(map, 'porteira', vec2(3, 3), spawns)).toBe('too-far')
    expect(checkTravel(map, 'janela', vec2(11, 10.5), spawns)).toBe('no-door')
    const nowhere = { doors: [{ ...gate, targetSpawn: 'sumiu' }] } as unknown as GameMap
    expect(checkTravel(nowhere, 'porteira', vec2(11, 10.5), spawns)).toBe('no-target')
  })
})
