import { describe, it, expect } from 'vitest'
import { defaultStarterLook } from '../account'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { tileKey } from '../player/PlayerDoc'
import { Ground } from '../ground/Ground'
import { GroundTileset } from '../ground/GroundTileset'
import { makeTestTilesetData } from '../ground/testTileset'
import { GROUND_TERRAIN } from '../ground/constants'
import { executeFarmCommand } from '../commands/farmState'
import { FARM_COMMAND } from '../commands/farmCommand'
import { HOUR_MS, DAY_MS } from '../constants/time'
import { weatherHourOf } from '../weather/weatherClock'
import { WET_FLOOR_MS } from './soilConstants'
import { bicaMorning, bicaDue } from './bica'
import { grownMsAt } from './growth'
import { addItem } from '../inventory/inventory'
import { cropById } from '../items/catalogue'
const dawn = Date.UTC(2026, 11, 18, 8)
function farm(level: number, size = 6) {
  const doc = createPlayerDoc({
    id: 'p',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sitio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: dawn - HOUR_MS,
  })
  doc.garden = { cols: size, rows: size }
  doc.repairs.bica = level
  doc.bicaWateredAt = dawn - DAY_MS
  doc.tiles = {}
  for (let v = 1; v <= 6; v++)
    for (let u = 1; u <= 6; u++) doc.tiles[tileKey(u, v)] = { tilled: true, wetUntil: 0, crop: null }
  doc.tiles['8,8'] = { tilled: true, wetUntil: 0, crop: null }
  const ground = new Ground(new GroundTileset(makeTestTilesetData(Object.values(GROUND_TERRAIN))), 10, 10)
  return { doc, ground, fieldOrigin: { u: 0, v: 0 } }
}
describe('bica (#277)', () => {
  it.each([
    [0, 0],
    [1, 2],
    [2, 4],
    [3, 6],
  ])('tier %i reaches only the nearest %i rows', (level, rows) => {
    const state = farm(level)
    const { doc } = state
    const energy = { ...doc.energy },
      can = doc.tools.canCharges
    executeFarmCommand(state, { type: FARM_COMMAND.tick }, dawn - 1)
    expect(doc.tiles['1,1']!.wetUntil).toBe(0)
    executeFarmCommand(state, { type: FARM_COMMAND.tick }, dawn)
    for (const [key, tile] of Object.entries(doc.tiles))
      expect(tile.wetUntil).toBe(Number(key.split(',')[1]) <= rows ? dawn + WET_FLOOR_MS : 0)
    expect(doc.energy).toEqual(energy)
    expect(doc.tools.canCharges).toBe(can)
  })
  it.each([-1, 0, 1])(
    'settles the second repair at dawn %+i ms without changing the first clock or greenhouse',
    (offset) => {
      const state = farm(1, 4)
      const { doc } = state
      doc.layout.secondGarden = { u: 6, v: 6, bica: 0 }
      doc.estufa = { '1,1': { tilled: true, wetUntil: 0, crop: null } }
      doc.builds.push({
        id: 1,
        what: { repair: 'bica', garden: 'second', level: 1 },
        place: null,
        startedAt: dawn - DAY_MS,
        readyAt: dawn + offset,
        helpers: [],
      })
      const { outcome } = executeFarmCommand(state, { type: FARM_COMMAND.tick }, dawn + HOUR_MS)
      expect(doc.tiles['1,1']!.wetUntil).toBe(dawn + WET_FLOOR_MS)
      expect(doc.tiles['8,8']!.wetUntil).toBe(offset <= 0 ? dawn + WET_FLOOR_MS : 0)
      expect(doc.estufa['1,1']!.wetUntil).toBe(0)
      expect(outcome.bica?.secondRows?.length ?? 0).toBe(offset <= 0 ? 2 : 0)
      expect(bicaDue(doc, dawn + HOUR_MS)).toBe(false)
      expect(doc.layout.secondGarden.bica).toBe(1)
      expect(doc.repairs.bica).toBe(1)
    },
  )
  it('never backdates a 10:00 repair, then waters on the following morning', () => {
    const state = farm(0)
    const { doc } = state
    delete doc.bicaWateredAt
    doc.builds.push({
      id: 1,
      what: { repair: 'bica', level: 1 },
      place: null,
      startedAt: dawn - DAY_MS,
      readyAt: dawn + 5 * HOUR_MS,
      helpers: [],
    })
    for (const hour of [5, 6, 23]) {
      const now = dawn + hour * HOUR_MS
      const { outcome } = executeFarmCommand(state, { type: FARM_COMMAND.tick }, now)
      expect(outcome.bica).toBeUndefined()
      expect(bicaDue(doc, now)).toBe(false)
      expect(doc.tiles['1,1']!.wetUntil).toBe(0)
    }
    const at = dawn + DAY_MS
    expect(bicaDue(doc, at)).toBe(true)
    expect(executeFarmCommand(state, { type: FARM_COMMAND.tick }, at).outcome.bica?.rows).toHaveLength(2)
    expect(bicaDue(doc, at)).toBe(false)
  })
  it('limits water to the current garden, tops up wet soil too and processes missed weather in order', () => {
    const state = farm(3, 4)
    const { doc } = state
    const wet = doc.tiles['2,1']!
    wet.wetUntil = dawn + WET_FLOOR_MS
    const tile = doc.tiles['1,1']!
    tile.crop = { cropId: 'rabanete', plantedAt: dawn - HOUR_MS, checkedAt: dawn - HOUR_MS, grownMs: 0 }
    doc.soilHour = weatherHourOf(dawn)
    const dry = { rain: false, stretch: 0, dew: false }
    const result = executeFarmCommand(
      state,
      { type: FARM_COMMAND.tick, soil: { fromHour: doc.soilHour, hours: [dry, dry] } },
      dawn + HOUR_MS,
    )
    expect(result.outcome.bica?.rows.flat()).toHaveLength(16)
    expect(tile.filledAt).toBe(dawn)
    expect(wet.filledAt).toBe(dawn)
    expect(tile.crop.grownMs).toBeGreaterThan(0)
    expect(tile.crop.dryMs).toBe(HOUR_MS)
    expect(doc.tiles['1,5']!.wetUntil).toBe(0)
    expect(bicaMorning(dawn - 1)).toBe(dawn - DAY_MS)
  })
  it('tops up a plot that still holds 10 h, so a long crop planted at 08:00 ripens without the can', () => {
    const state = farm(3)
    const { doc } = state
    const tile = doc.tiles['1,1']!
    tile.wetUntil = dawn + 10 * HOUR_MS
    executeFarmCommand(state, { type: FARM_COMMAND.tick }, dawn)
    const sheet = cropById('mandioca')!
    const plantedAt = dawn + 3 * HOUR_MS
    doc.progress.level = sheet.unlockLevel
    addItem(doc.inventory, sheet.seedId, 1)
    executeFarmCommand(state, { type: FARM_COMMAND.plant, u: 1, v: 1, seedId: sheet.seedId }, plantedAt)
    expect(grownMsAt(tile.crop!, tile, sheet, plantedAt + sheet.growMs)).toBe(sheet.growMs)
  })
})
