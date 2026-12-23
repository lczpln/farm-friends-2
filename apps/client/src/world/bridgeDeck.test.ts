import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { MAP_ID, RIVER_DOOR, RIVER_HOME_DOOR, RIVER_SPAWN, doorCentre, loadTiledMap, type TiledMap } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { BRIDGE_DECK } from '../constants/bridge'
import { bridgeRise } from './bridgeDeck'

const here = dirname(fileURLToPath(import.meta.url))
const mapOf = (file: string) =>
  loadTiledMap(JSON.parse(readFileSync(join(here, `../../../../maps/${file}.tmj`), 'utf8')) as TiledMap)

describe('the footbridge deck (#275)', () => {
  it.each([
    [MAP_ID.farm, RIVER_DOOR, RIVER_SPAWN.farmFromRiver],
    [MAP_ID.river, RIVER_HOME_DOOR, RIVER_SPAWN.fromFarm],
  ])('climbs from the spawn before it to its door (%s)', (file, doorName, spawnName) => {
    const map = mapOf(file)
    const rise = bridgeRise(map)
    const door = doorCentre(map.doors.find((candidate) => candidate.name === doorName)!)
    const spawn = map.spawns.get(spawnName)!
    const heights = [0, 0.25, 0.5, 0.75, 1].map((share) => rise(door.x, spawn.y + (door.y - spawn.y) * share))
    expect(heights[0]).toBe(0)
    expect(heights).toEqual([...heights].sort((a, b) => a - b))
    expect(heights.at(-1)).toBeGreaterThan(BRIDGE_DECK.landingPx + BRIDGE_DECK.risePx / 2)
    expect(rise(door.x + 1, door.y)).toBe(0)
  })

  it('leaves a map without a bridge flat', () => {
    expect(bridgeRise(mapOf('vila'))(16.5, 1)).toBe(0)
  })
})
