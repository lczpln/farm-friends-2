import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { settleBuilds, startBuild } from '../builds/builds'
import { BUILD_ID } from '../constants/builds'
import { REPAIR_ID, REPAIRS, REPAIRS_SOON } from '../constants/repairs'
import { HOUR_MS } from '../constants/time'
import { addItem, countOf } from '../inventory/inventory'
import { BAR_ITEM_ID } from '../items/bars'
import { MATERIAL_ID } from '../items/materials'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { BRAZIL_UTC_OFFSET_MS } from '../time/brazilTime'
import { checkOrderRepair, orderRepair, repairLevelOf, repairRefusalNumber, REPAIR_REFUSAL } from './repairs'

const at = (hour: number, day = 10) => Date.UTC(2026, 11, day, hour) - BRAZIL_UTC_OFFSET_MS

/** A farm rich enough for any repair, at a Nível high enough for all of them. */
function farm(overrides: { level?: number; reis?: number; wood?: number; stone?: number } = {}) {
  const doc = createPlayerDoc({
    id: 'owner',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: at(10),
  })
  doc.progress.level = overrides.level ?? 50
  doc.wallet.reis = overrides.reis ?? 1_000_000
  // A stack holds 99, so plenty comes as several.
  for (const [id, count] of [
    [MATERIAL_ID.lenha, overrides.wood ?? 300],
    [MATERIAL_ID.pedra, overrides.stone ?? 300],
  ] as const) {
    for (let left = count; left > 0; left -= 99) addItem(doc.inventory, id, Math.min(left, 99))
  }
  return doc
}

describe('ordering a repair', () => {
  it('charges once for the monjolo and uses only Tio’s working hours', () => {
    const d = farm({ level: 12, reis: 18000, wood: 40, stone: 60 })
    expect(orderRepair(d, 'monjolo', at(18), true)).toBe(REPAIR_REFUSAL.level)
    d.progress.level = 13
    expect(orderRepair(d, 'monjolo', at(18), true)).toBeNull()
    expect(d.wallet.reis).toBe(0)
    expect(countOf(d.inventory, 'lenha')).toBe(0)
    expect(countOf(d.inventory, 'pedra')).toBe(0)
    expect(settleBuilds(d, at(8, 11) - 1)).toEqual([])
    expect(settleBuilds(d, at(8, 11))).toHaveLength(1)
    expect(d.repairs.monjolo).toBe(1)
    expect(checkOrderRepair(d, 'monjolo', true)).toBe(REPAIR_REFUSAL.done)
  })
  it('builds the station one level at a time at the three agreed prices, levels and working times', () => {
    const doc = farm()
    const rows = [
      [7, 2400, 30, 10, 0, 2],
      [15, 13000, 40, 30, 3, 4],
      [29, 25500, 30, 40, 6, 6],
    ] as const
    rows.forEach(([nivel, reis, wood, stone, bars, hours], index) => {
      const start = at(9, 10 + index)
      expect(REPAIRS.estacao[index]).toMatchObject({ nivel, reis, wood, stone, hours })
      expect(REPAIRS.estacao[index]?.copperBars ?? 0).toBe(bars)
      doc.progress.level = nivel - 1
      expect(orderRepair(doc, 'estacao', start, true)).toBe(REPAIR_REFUSAL.level)
      doc.progress.level = 29
      if (bars) {
        expect(orderRepair(doc, 'estacao', start, true)).toBe(REPAIR_REFUSAL.bars)
        addItem(doc.inventory, BAR_ITEM_ID.copper, bars)
      }
      const before = doc.wallet.reis
      expect(orderRepair(doc, 'estacao', start, true)).toBeNull()
      expect(doc.wallet.reis).toBe(before - reis)
      expect(countOf(doc.inventory, BAR_ITEM_ID.copper)).toBe(0)
      expect(doc.builds[0]?.what).toEqual({ repair: 'estacao', level: index + 1 })
      expect(orderRepair(doc, 'estacao', start, true)).toBe(REPAIR_REFUSAL.busy)
      expect(repairLevelOf(doc, 'estacao')).toBe(index)
      settleBuilds(doc, start + hours * HOUR_MS)
      expect(repairLevelOf(doc, 'estacao')).toBe(index + 1)
    })
    expect(checkOrderRepair(doc, 'estacao', true)).toBe(REPAIR_REFUSAL.done)
  })

  it('takes exactly the table`s réis, wood and stone and starts one job of its hours', () => {
    const doc = farm({ reis: 10_000, wood: 40, stone: 5 })
    const row = REPAIRS[REPAIR_ID.casinha][0]!
    expect(orderRepair(doc, REPAIR_ID.casinha, at(10), true)).toBeNull()
    expect(doc.wallet.reis).toBe(10_000 - row.reis)
    expect(countOf(doc.inventory, MATERIAL_ID.lenha)).toBe(40 - row.wood)
    expect(countOf(doc.inventory, MATERIAL_ID.pedra)).toBe(5 - row.stone)
    expect(doc.builds).toHaveLength(1)
    expect(doc.builds[0]).toMatchObject({
      what: { repair: 'casinha', level: 1 },
      readyAt: at(10) + row.hours * HOUR_MS,
    })
  })

  it('refuses each way it can fail, changing nothing', () => {
    const rich = farm()
    expect(checkOrderRepair(rich, REPAIR_ID.casinha, false)).toBe(REPAIR_REFUSAL.away)
    for (const soon of REPAIRS_SOON) expect(checkOrderRepair(rich, soon, true)).toBe(REPAIR_REFUSAL.soon)
    expect(checkOrderRepair(farm({ level: 7 }), REPAIR_ID.casinha, true)).toBe(REPAIR_REFUSAL.level)
    expect(checkOrderRepair(farm({ reis: 3_499 }), REPAIR_ID.casinha, true)).toBe(REPAIR_REFUSAL.coins)
    expect(checkOrderRepair(farm({ wood: 29 }), REPAIR_ID.casinha, true)).toBe(REPAIR_REFUSAL.wood)
    expect(checkOrderRepair(farm({ stone: 39 }), REPAIR_ID.ponte, true)).toBe(REPAIR_REFUSAL.stone)
    const busy = farm()
    startBuild(busy, BUILD_ID.silo, null, at(10))
    expect(checkOrderRepair(busy, REPAIR_ID.casinha, true)).toBe(REPAIR_REFUSAL.busy)
    const poor = farm({ wood: 5 })
    const before = { reis: poor.wallet.reis, wood: countOf(poor.inventory, MATERIAL_ID.lenha) }
    expect(orderRepair(poor, REPAIR_ID.casinha, at(10), true)).toBe(REPAIR_REFUSAL.wood)
    expect({ reis: poor.wallet.reis, wood: countOf(poor.inventory, MATERIAL_ID.lenha) }).toEqual(before)
    expect(poor.builds).toEqual([])
  })

  it('sets the level once when the job finishes, and the next order is the level above it', () => {
    const doc = farm()
    expect(repairLevelOf(doc, REPAIR_ID.estufa)).toBe(0)
    expect(orderRepair(doc, REPAIR_ID.estufa, at(5), true)).toBeNull()
    expect(settleBuilds(doc, at(16))).toEqual([])
    expect(repairLevelOf(doc, REPAIR_ID.estufa)).toBe(0)
    // 12 working hours from 05:00: 14 h a day, so it is ready at 17:00.
    expect(settleBuilds(doc, at(17))).toHaveLength(1)
    expect(repairLevelOf(doc, REPAIR_ID.estufa)).toBe(1)
    expect(settleBuilds(doc, at(18))).toEqual([])
    expect(repairLevelOf(doc, REPAIR_ID.estufa)).toBe(1)
    expect(orderRepair(doc, REPAIR_ID.estufa, at(18), true)).toBeNull()
    expect(doc.builds[0]!.what).toEqual({ repair: 'estufa', level: 2 })
  })

  it('refuses a repair already at its top level', () => {
    const doc = farm()
    doc.repairs[REPAIR_ID.casinha] = 1
    expect(checkOrderRepair(doc, REPAIR_ID.casinha, true)).toBe(REPAIR_REFUSAL.done)
    doc.repairs[REPAIR_ID.bica] = 3
    expect(checkOrderRepair(doc, REPAIR_ID.bica, true)).toBe(REPAIR_REFUSAL.done)
  })
})

describe("the number in Tio's refusal line (#273)", () => {
  it('says how much wood or stone is missing, or the Nível the repair waits for', () => {
    const ponte = REPAIRS[REPAIR_ID.ponte][0]!
    const short = farm({ level: ponte.nivel, wood: ponte.wood - 7, stone: ponte.stone - 3 })
    expect(repairRefusalNumber(short, REPAIR_ID.ponte, REPAIR_REFUSAL.wood)).toBe(7)
    expect(repairRefusalNumber(short, REPAIR_ID.ponte, REPAIR_REFUSAL.stone)).toBe(3)
    const young = farm({ level: 1 })
    expect(repairRefusalNumber(young, REPAIR_ID.ponte, REPAIR_REFUSAL.level)).toBe(ponte.nivel)
    expect(repairRefusalNumber(young, REPAIR_ID.ponte, REPAIR_REFUSAL.busy)).toBeUndefined()
  })
})
