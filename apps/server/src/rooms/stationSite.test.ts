import {
  addItem,
  cellOf,
  cellsOfPiece,
  checkFence,
  checkPlantTree,
  FARM_MAP_FILES,
  FARM_REFUSAL,
  fenceSite,
  findStationSite,
  movePiece,
  ORCHARD,
  pieceOf,
  placeDecoration,
  plantTree,
} from '@ff2/shared'
import { beforeAll, describe, expect, it } from 'vitest'
import { loadFarmWorlds, type FarmWorlds } from './farmWorld'
import { groundOf, newLayoutFarm, pieceNamed } from './farmLayoutFixture'

let worlds: FarmWorlds
beforeAll(async () => {
  worlds = await loadFarmWorlds()
})

const GRAPE = ORCHARD[0]

describe.each(FARM_MAP_FILES)('the place kept for the weather station on %s', (file) => {
  const farmWithSapling = () => {
    const farm = newLayoutFarm(worlds, file)
    farm.doc.progress.level = GRAPE.level
    addItem(farm.doc.inventory, GRAPE.sapling, 1)
    // The bucket stands too near the site for a tree there.
    expect(movePiece(farm, { map: pieceNamed(farm, 'balde').id }, { x: 14.5, y: 9.5 })).toBeNull()
    const station = pieceNamed(farm, 'estacao')
    return { farm, station, site: cellOf(station.position.x, station.position.y) }
  }
  const order = ({ doc, now }: ReturnType<typeof farmWithSapling>['farm']) =>
    doc.builds.push({
      id: 1,
      what: { repair: 'estacao', level: 1 },
      place: null,
      startedAt: now,
      readyAt: now + 1,
      helpers: [],
    })

  it('is free ground to plant, fence and decorate until the station is ordered', () => {
    const { farm, site } = farmWithSapling()
    const plant = () => checkPlantTree(farm, site.u, site.v, [], GRAPE.sapling)
    expect(plant()).toBeNull()
    const decorated = farmWithSapling().farm
    addItem(decorated.doc.inventory, 'vaso-de-flor', 1)
    expect(placeDecoration(decorated, 'vaso-de-flor', { x: site.u + 0.5, y: site.v + 0.5 })).toBeNull()
    order(farm)
    expect(plant()).toBe(FARM_REFUSAL.noRoomForTree)
    farm.doc.builds = []
    farm.doc.repairs.estacao = 1
    expect(plant()).toBe(FARM_REFUSAL.noRoomForTree)
  })

  it('takes a decoration fence right through it until then', () => {
    const { farm, station } = farmWithSapling()
    const cells = cellsOfPiece(station)
    const right = cells.find(({ u, v }) => cells.some((cell) => cell.u === u - 1 && cell.v === v))
    const front = cells.find(({ u, v }) => cells.some((cell) => cell.u === u && cell.v === v - 1))
    const run = right ? { ...right, dir: 'v' as const } : { ...front!, dir: 'u' as const }
    expect(checkFence(fenceSite(farm)!, [run])).toBeNull()
    farm.doc.repairs.estacao = 1
    expect(checkFence(fenceSite(farm)!, [run])).toBe(FARM_REFUSAL.spotTaken)
  })

  it('stays the place of the station when nothing stands there', () => {
    const { farm, station } = farmWithSapling()
    order(farm)
    findStationSite(farm)
    expect(farm.doc.layout.moved[station.id]).toBeUndefined()
  })

  it('gives way to what was planted there: the station goes to free ground close by', () => {
    const { farm, station, site } = farmWithSapling()
    const tree = plantTree(farm, site.u, site.v, GRAPE.sapling)
    expect(tree).toEqual(expect.any(Number))
    order(farm)
    findStationSite(farm)
    const { x, y } = farm.doc.layout.moved[station.id]!
    expect(Math.hypot(x - station.position.x, y - station.position.y)).toBeLessThan(4)
    const moved = pieceOf(farm.wilds.map!, farm.doc.layout, { map: station.id })!
    expect(cellsOfPiece(moved)).not.toContainEqual(site)
    expect(groundOf(farm).isBlockedAt(x, y)).toBe(true)
    expect(farm.doc.wilds[tree as number]?.at).toEqual({ u: site.u + 0.5, v: site.v + 0.5 })
  })
})
