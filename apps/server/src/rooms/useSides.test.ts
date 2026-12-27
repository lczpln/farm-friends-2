import {
  FARM_MAP_FILES,
  gardenSizes,
  MAP_SPAWN,
  reachableCells,
  reachesUseSide,
  USE_SIDES,
  type CollisionGrid,
  type GameMap,
} from '@ff2/shared'
import { beforeAll, describe, expect, it } from 'vitest'
import { groundOf, newLayoutFarm } from './farmLayoutFixture'
import { loadFarmWorlds, type FarmWorlds } from './farmWorld'
import { loadWorldMaps, type WorldMaps } from './worldMaps'

let worlds: FarmWorlds
let maps: WorldMaps
beforeAll(async () => {
  worlds = await loadFarmWorlds()
  maps = await loadWorldMaps(worlds.plain.map)
})

/** The pieces used only from some sides that stand on a map, and which of them a farmer coming in there reaches so. */
function fronts(map: GameMap, spawn: string, grid: CollisionGrid = map.collision) {
  const reached = reachableCells(grid, map.spawns.get(spawn)!)
  const pieces = map.pieces.filter((piece) => USE_SIDES[piece.piece])
  return {
    all: pieces.map((p) => p.piece),
    open: pieces.filter((p) => reachesUseSide(grid, reached, p)).map((p) => p.piece),
  }
}

describe('the sides a piece is used from, on the real maps', () => {
  it('leaves room before every board and the donation box of the village, and before the ranking sign of the hill', () => {
    const village = fronts(maps.village, MAP_SPAWN.villageFromFarm)
    expect(village.all.sort()).toEqual(['caixa-doacao', 'mural', 'mural', 'mural'])
    expect(village.open.sort()).toEqual(village.all)
    const hill = fronts(maps.morro, MAP_SPAWN.morroFromVillage)
    expect(hill.all).toEqual(['placa-mata'])
    expect(hill.open).toEqual(hill.all)
  })

  it('leaves room before the stove of the kitchen for who comes in by the farmhouse door (#803)', () => {
    const kitchen = fronts(maps.houses['casa-cozinha'], MAP_SPAWN.houseFromFarm)
    expect(kitchen.all).toEqual(['fogao'])
    expect(kitchen.open).toEqual(kitchen.all)
  })

  it.each(FARM_MAP_FILES)('leaves room before the mailbox of %s at every garden size', (file) => {
    const farm = newLayoutFarm(worlds, file)
    for (const size of gardenSizes()) {
      farm.doc.garden = size
      const mailbox = fronts(farm.wilds.map!, MAP_SPAWN.farmFromVillage, groundOf(farm))
      expect(mailbox.all).toEqual(['caixa-correio'])
      expect(mailbox.open).toEqual(mailbox.all)
    }
  })
})
