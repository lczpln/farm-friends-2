import { beforeAll, describe, it, expect } from 'vitest'
import {
  BUILD_ID,
  FARM_MAP_FILES,
  FARM_COMMAND,
  FARM_REFUSAL,
  GARDEN_START,
  GARDEN_STEPS,
  gardenSizeFor,
  SECOND_BICA_ID,
  HOUR_MS,
  DAY_MS,
  PLACE_REFUSAL,
  addItem,
  bicaMorning,
  buildCandidate,
  buyGardenStep,
  checkPlacedBuild,
  confirmBuild,
  countOf,
  movePiece,
  settleBuilds,
  theftCapacity,
  parseFarmLayout,
  withLayout,
  runFarmCommand,
  checkPlace,
  parsePlayerCommand,
  tillPlot,
  tileKey,
  waterBica,
  plantSeed,
  nextRepairLevel,
  growthGroundFor,
  repairsView,
  workingTimeBetween,
} from '@ff2/shared'
import { loadFarmWorlds, type FarmWorlds } from './farmWorld'
import { newLayoutFarm, NOON } from './farmLayoutFixture'

let worlds: FarmWorlds
beforeAll(async () => {
  worlds = await loadFarmWorlds()
})
const build = BUILD_ID.secondGarden
const at = { x: 26, y: 22 }
const ref = { garden: 'second' } as const
const repair = { type: FARM_COMMAND.bica, garden: 'second', level: 1 } as const

describe.each(FARM_MAP_FILES)('second garden #270 on %s', (file) => {
  function ready() {
    const farm = newLayoutFarm(worlds, file)
    const { doc } = farm
    doc.progress.level = 42
    doc.wallet.reis = 1_500_000
    doc.repairs.bica = 2
    doc.buildPlan = build
    addItem(doc.inventory, 'lenha', 350)
    addItem(doc.inventory, 'pedra', 400)
    for (const spot of farm.wilds.all()) doc.wilds[spot.id] = { stage: null, hits: 0, regrowAt: null, at: null }
    return farm
  }
  it('requires level 42, one payment and 12 working hours without first garden expansion', () => {
    const farm = ready()
    const { doc } = farm
    doc.progress.level = 41
    expect(confirmBuild(farm, build, at)).toBe(FARM_REFUSAL.locked)
    doc.progress.level = 42
    expect(buildCandidate(farm, build, { x: 18, y: 17 }).refusal).toBe(FARM_REFUSAL.spotTaken)
    expect(confirmBuild(farm, build, at)).toBeNull()
    expect(doc.wallet.reis).toBe(1_140_000)
    expect(countOf(doc.inventory, 'lenha')).toBe(230)
    expect(countOf(doc.inventory, 'pedra')).toBe(320)
    expect(doc.garden).toEqual(GARDEN_START)
    expect(doc.builds[0]?.place).toEqual(at)
    const end = doc.builds[0]!.readyAt
    expect(workingTimeBetween(NOON, end)).toBe(12 * HOUR_MS)
    expect(confirmBuild(farm, build, at)).toBe(FARM_REFUSAL.locked)
    expect(movePiece(farm, ref, { x: 25, y: 22 })).toBe(FARM_REFUSAL.workBusy)
    expect(tillPlot(farm, 26, 22)).toBe(FARM_REFUSAL.outsideGarden)
    expect(runFarmCommand(farm, repair).refusal).toBeTruthy()
    expect(growthGroundFor(doc, farm.wilds)?.isClosed(26, 22)).toBe(true)
    expect(theftCapacity(doc)).toBe(16)
    settleBuilds(doc, end)
    expect(theftCapacity(doc)).toBe(32)
    expect(doc.layout.secondGarden).toEqual({ u: 25, v: 21, size: GARDEN_START, bica: 0 })
    expect(checkPlacedBuild(doc, build)).toBe(FARM_REFUSAL.locked)
    expect(doc.repairs.bica).toBe(2)
    expect(nextRepairLevel(doc, 'bica', 'first')).toBeUndefined()
  })
  it('pays the standard ladder on the second sign once per target and moves all 36 cells', () => {
    const farm = ready()
    const { doc, wilds } = farm
    const grow = { type: FARM_COMMAND.growGarden, garden: 'second', plots: 20 } as const
    expect(parsePlayerCommand(grow)).toEqual(grow)
    for (const invalid of [
      { ...grow, garden: 'third' },
      { ...grow, plots: 16 },
      { ...grow, plots: undefined },
    ])
      expect(parsePlayerCommand(invalid)).toBeNull()
    expect(runFarmCommand(farm, grow).refusal).toBe(FARM_REFUSAL.gardenLocked)
    expect(confirmBuild(farm, build, at)).toBeNull()
    expect(runFarmCommand(farm, grow).refusal).toBe(FARM_REFUSAL.gardenLocked)
    farm.now = doc.builds[0]!.readyAt
    settleBuilds(doc, farm.now)
    const second = doc.layout.secondGarden!
    expect(gardenSizeFor(doc, 'second')).toEqual(GARDEN_START)
    second.bica = 2
    doc.progress.level = 45
    let cash = doc.wallet.reis
    expect(runFarmCommand(farm, { ...grow, plots: 25 }).refusal).toBe(FARM_REFUSAL.gardenLocked)
    doc.layout.placed.push({ id: doc.layout.nextPlacedId++, map: 'farm', frame: 'bau', position: { x: 31.5, y: 22.5 } })
    expect(runFarmCommand(farm, grow).refusal).toBe(FARM_REFUSAL.fenceBlocked)
    doc.layout.placed = []
    expect(doc.wallet.reis).toBe(cash)
    for (const step of GARDEN_STEPS) {
      const command = { ...grow, plots: step.plots }
      expect(runFarmCommand(farm, command).gardenStep).toEqual(step)
      cash -= step.price
      expect(runFarmCommand(farm, command).refusal).toBeTruthy()
      expect(doc.wallet.reis).toBe(cash)
      expect(doc.garden).toEqual(GARDEN_START)
      expect(theftCapacity(doc)).toBe(16 + step.plots)
      expect(second.size).toEqual({ cols: step.cols, rows: step.rows })
      expect(!!nextRepairLevel(doc, 'bica', 'second')).toBe(step.rows > 4)
      expect(second.bica).toBe(2)
    }
    expect(cash).toBe(953800)
    expect(tillPlot(farm, 31, 27)).toBeNull()
    expect(movePiece(farm, ref, { x: 25, y: 22 })).toBeNull()
    expect(doc.tiles['30,27']?.tilled).toBe(true)
    expect(doc.tiles['31,27']).toBeUndefined()
    const layout = parseFarmLayout(JSON.stringify(doc.layout))
    expect(layout.secondGarden?.size).toEqual({ cols: 6, rows: 6 })
    const map = withLayout(wilds.map!, layout)
    expect(checkPlace(map, { x: 30, y: 27 }, { type: FARM_COMMAND.till, u: 30, v: 27 })).toBeNull()
    expect(growthGroundFor(doc, wilds)?.isClosed(30, 27)).toBe(true)
    const dawn = bicaMorning(farm.now) + DAY_MS
    waterBica(farm, dawn)
    expect(doc.tiles['30,27']!.wetUntil).toBe(0)
    farm.now = dawn
    expect(runFarmCommand(farm, { ...repair, level: 3 }).refusal).toBeNull()
    expect(doc.wallet.reis).toBe(cash - 465000)
    farm.now += DAY_MS
    runFarmCommand(farm, { type: FARM_COMMAND.tick })
    expect(second.bica).toBe(3)
    expect(doc.repairs.bica).toBe(2)
    expect(doc.tiles['30,27']!.wetUntil).toBeGreaterThan(farm.now)
  })
  it('carries crops, validates targeted work, preserves both watering clocks after reload', () => {
    const farm = ready()
    const { doc, wilds } = farm
    expect(confirmBuild(farm, build, at)).toBeNull()
    farm.now = doc.builds[0]!.readyAt
    settleBuilds(doc, farm.now)
    expect(tillPlot(farm, 26, 22)).toBeNull()
    expect(tillPlot(farm, 26, 24)).toBeNull()
    addItem(doc.inventory, 'semente-rabanete', 1)
    expect(plantSeed(farm, 26, 22, 'semente-rabanete')).toBeNull()
    const primary = tileKey(18, 17)
    doc.tiles[primary] = { tilled: true, wetUntil: 0, crop: null }
    const dawn = bicaMorning(farm.now) + DAY_MS
    expect(waterBica(farm, dawn)?.rows.flat()).toContainEqual({ u: 18, v: 17 })
    expect(doc.tiles['26,22']!.wetUntil).toBe(0)
    farm.now = dawn
    expect(movePiece(farm, ref, { x: 18, y: 17 })).toBe(FARM_REFUSAL.spotTaken)
    expect(movePiece(farm, ref, { x: 25, y: 22 })).toBeNull()
    expect(doc.tiles['25,22']?.crop?.cropId).toBe('rabanete')
    expect(doc.tiles['26,22']).toBeUndefined()
    expect(movePiece(farm, { garden: true }, { x: 17, y: 18 })).toBeNull()
    expect(buyGardenStep(farm)).toMatchObject({ cols: 5, rows: 4 })
    const map = withLayout(wilds.map!, parseFarmLayout(JSON.stringify(doc.layout)))
    const second = map.pieces.find((p) => p.id === SECOND_BICA_ID)!
    expect(second.position).toEqual({ x: 25, y: 20.4 })
    expect(checkPlace(map, { x: 18, y: 15 }, repair)).toBe(PLACE_REFUSAL.tooFar)
    expect(checkPlace(map, second.position, repair)).toBeNull()
    expect(checkPlace(map, { x: 25, y: 22 }, { type: FARM_COMMAND.till, u: 25, v: 22 })).toBeNull()
    expect(parsePlayerCommand(repair)).toEqual(repair)
    expect(parsePlayerCommand({ ...repair, garden: 'third' })).toBeNull()
    const cash = doc.wallet.reis
    expect(runFarmCommand(farm, repair).refusal).toBeNull()
    expect(repairsView(doc, farm.now).workingGarden).toBe('second')
    expect(movePiece(farm, ref, at)).toBe(FARM_REFUSAL.workBusy)
    expect(runFarmCommand(farm, repair).refusal).toBeTruthy()
    expect(doc.wallet.reis).toBe(cash - 300000)
    const loaded = { ...farm, doc: JSON.parse(JSON.stringify(doc)) as typeof doc, now: dawn + DAY_MS }
    runFarmCommand(loaded, { type: FARM_COMMAND.tick })
    expect(loaded.doc.repairs.bica).toBe(2)
    expect(loaded.doc.layout.secondGarden?.bica).toBe(1)
    expect(loaded.doc.tiles['25,22']!.wetUntil).toBeGreaterThan(loaded.now)
    expect(loaded.doc.tiles['25,24']!.wetUntil).toBe(0)
    expect(loaded.doc.tiles['17,18']!.wetUntil).toBeGreaterThan(loaded.now)
    expect(waterBica(loaded, loaded.now)).toBeUndefined()
    expect(runFarmCommand(loaded, repair).refusal).toBeTruthy()
    expect(runFarmCommand(loaded, { ...repair, level: 2 }).refusal).toBeNull()
    loaded.now += DAY_MS
    runFarmCommand(loaded, { type: FARM_COMMAND.tick })
    expect(loaded.doc.tiles['25,24']!.wetUntil).toBeGreaterThan(loaded.now)
    expect(loaded.doc.layout.secondGarden?.bica).toBe(2)
    loaded.doc.progress.level = 45
    expect(runFarmCommand(loaded, { ...repair, level: 3 }).refusal).toBe(FARM_REFUSAL.locked)
    expect(loaded.doc.wallet.reis).toBe(cash - 665000)
  })
})
