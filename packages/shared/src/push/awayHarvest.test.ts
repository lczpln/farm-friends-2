import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { DAY_MS, HOUR_MS, MINUTE_MS } from '../constants/time'
import { cropById } from '../items/catalogue'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { cloneDoc, type FarmTile, type PlayerDoc } from '../player/PlayerDoc'
import { weatherHourOf } from '../weather/weatherClock'
import type { SoilHour } from '../farming/soilWater'
import { GROWN_WILD_FIRST_ID } from '../wilds/wildIds'
import { awayHarvests } from './awayHarvest'

/** 20:00 Brasília on 2026-12-12. */
const EVENING = Date.UTC(2026, 11, 12, 23)
const MIDNIGHT = EVENING + 4 * HOUR_MS
const CORN_MS = cropById('milho')!.growMs

function away(): PlayerDoc {
  const doc = createPlayerDoc({
    id: 'p1',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'mata', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 10, y: 10 },
    now: EVENING,
  })
  doc.tiles = {}
  return doc
}
const corn = (wetUntil: number): FarmTile => ({
  tilled: true,
  wetUntil,
  crop: { cropId: 'milho', plantedAt: EVENING, grownMs: 0, checkedAt: EVENING },
})
const readyAt = (doc: PlayerDoc, at: number) =>
  awayHarvests(doc, at)
    .filter((each) => each.isReadyAt(at))
    .map(({ itemId }) => itemId)

describe('what is ready on a farm nobody is on', () => {
  it('knows when the fruit of a planted tree can be taken, and the next one apart', () => {
    const doc = away()
    const tree = { stage: 'laranjeira_adulta', hits: 0, regrowAt: EVENING + HOUR_MS, at: { u: 5.5, v: 5.5 } }
    doc.wilds[GROWN_WILD_FIRST_ID] = tree
    expect(readyAt(doc, EVENING + HOUR_MS - 1)).toEqual([])
    expect(readyAt(doc, EVENING + HOUR_MS)).toEqual(['fruta-laranja'])
    const [first] = awayHarvests(doc, EVENING)
    tree.regrowAt += DAY_MS
    expect(awayHarvests(doc, EVENING)[0]!.id).not.toBe(first!.id)
  })

  it('knows the greenhouse’s crop to the moment, and that a dry one waits for water', () => {
    const doc = away()
    doc.estufa = { '1,1': corn(EVENING + DAY_MS), '2,1': corn(EVENING + CORN_MS / 2) }
    const before = cloneDoc(doc)
    expect(readyAt(doc, EVENING + CORN_MS - 1)).toEqual([])
    expect(readyAt(doc, EVENING + CORN_MS)).toEqual(['milho'])
    expect(readyAt(doc, EVENING + 2 * CORN_MS)).toEqual(['milho'])
    expect(doc).toEqual(before)
  })

  it('counts the rain that fell on the garden meanwhile', () => {
    const doc = away()
    doc.tiles = { '1,1': corn(EVENING + MINUTE_MS) }
    doc.soilHour = weatherHourOf(EVENING) + 1
    const later = EVENING + 12 * HOUR_MS
    const hours: SoilHour[] = Array.from({ length: 12 }, (_, i) => ({ rain: i === 0, dew: false, stretch: 0 }))
    const ready = (rained: boolean) =>
      awayHarvests(doc, later, undefined, {
        fromHour: doc.soilHour,
        hours: hours.map((hour) => ({ ...hour, rain: hour.rain && rained })),
      }).some((each) => each.isReadyAt(later))
    expect([ready(false), ready(true)]).toEqual([false, true])
  })

  it('has the eggs and the milk of fed animals from midnight on', () => {
    const doc = away()
    doc.coop.size = 4
    doc.coop.hens = [0, 1].map((slot) => ({ id: slot + 1, slot, streak: 0, nest: null }))
    doc.barn.size = 4
    doc.barn.animals = [{ id: 1, kind: 'cabra', stall: 0, slot: 1, streak: 0, milk: null }]
    doc.mealDay = Math.floor((EVENING - 3 * HOUR_MS) / DAY_MS)
    expect(readyAt(doc, MIDNIGHT - 1)).toEqual([])
    expect(readyAt(doc, MIDNIGHT)).toEqual(['ovo', 'leite-cabra'])
  })
})
