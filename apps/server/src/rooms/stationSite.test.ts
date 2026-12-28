import {
  addItem,
  cellOf,
  cellsOfPiece,
  checkFence,
  checkPlantTree,
  confirmBuild,
  countOf,
  FARM_MAP_FILES,
  FARM_REFUSAL,
  fenceSite,
  movePiece,
  ORCHARD,
  placeDecoration,
  plantTree,
  removeItem,
  REPAIR_ID,
  REPAIRS,
} from '@ff2/shared'
import { beforeAll, describe, expect, it } from 'vitest'
import { loadFarmWorlds, type FarmWorlds } from './farmWorld'
import { groundOf, newLayoutFarm, pieceNamed } from './farmLayoutFixture'

let worlds: FarmWorlds
beforeAll(async () => {
  worlds = await loadFarmWorlds()
})

const GRAPE = ORCHARD[0]
/** Clear grass on every farm. */
const OPEN_SPOT = { x: 23.5, y: 32.5 }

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

  /** A farm where Tio has accepted the station: its owner shows where it goes. */
  const planned = () => {
    const site = farmWithSapling()
    const { doc } = site.farm
    const first = REPAIRS.estacao[0]!
    doc.progress.level = Math.max(first.nivel, GRAPE.level)
    doc.wallet.reis = first.reis
    addItem(doc.inventory, 'lenha', first.wood)
    addItem(doc.inventory, 'pedra', first.stone)
    doc.buildPlan = REPAIR_ID.estacao
    return site
  }

  it('is paid and starts where the owner shows, beside what they planted on its old place', () => {
    const { farm, station, site } = planned()
    const { doc } = farm
    expect(plantTree(farm, site.u, site.v, GRAPE.sapling)).toEqual(expect.any(Number))
    expect(confirmBuild(farm, REPAIR_ID.estacao, station.position)).toBe(FARM_REFUSAL.spotTaken)
    expect(doc.wallet.reis).toBe(REPAIRS.estacao[0]!.reis)
    const wanted = OPEN_SPOT
    expect(confirmBuild(farm, REPAIR_ID.estacao, wanted)).toBeNull()
    expect(doc.builds[0]?.what).toEqual({ repair: REPAIR_ID.estacao, level: 1 })
    expect(doc.wallet.reis).toBe(0)
    expect(countOf(doc.inventory, 'lenha')).toBe(0)
    expect(doc.buildPlan).toBeNull()
    const moved = doc.layout.moved[station.id]!
    expect(cellOf(moved.x, moved.y)).toEqual(cellOf(wanted.x, wanted.y))
    expect(groundOf(farm).isBlockedAt(moved.x, moved.y)).toBe(true)
  })

  it('needs the plan made beside Tio, and what it costs still in hand', () => {
    const { farm } = planned()
    const { doc } = farm
    doc.buildPlan = null
    expect(confirmBuild(farm, REPAIR_ID.estacao, OPEN_SPOT)).toBe(FARM_REFUSAL.locked)
    doc.buildPlan = REPAIR_ID.estacao
    doc.wallet.reis--
    expect(confirmBuild(farm, REPAIR_ID.estacao, OPEN_SPOT)).toBe(FARM_REFUSAL.notEnoughMoney)
    doc.wallet.reis++
    removeItem(doc.inventory, 'pedra', 1)
    expect(confirmBuild(farm, REPAIR_ID.estacao, OPEN_SPOT)).toBe(FARM_REFUSAL.notEnoughItems)
    expect(doc.builds).toEqual([])
    expect(doc.layout.moved).not.toHaveProperty(String(pieceNamed(farm, 'estacao').id))
    expect(confirmBuild(farm, REPAIR_ID.estacao, null)).toBeNull()
    expect(doc.buildPlan).toBeNull()
  })
})
