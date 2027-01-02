import { describe, expect, it } from 'vitest'
import { BIOMES } from '../account/biomes'
import { HOUR_MS, MINUTE_MS } from '../constants/time'
import { NORMAL_GROWTH, settleGrowth, type GrowthSpeed } from '../farming/growth'
import { cropById } from '../items/catalogue'
import { CROPS } from '../items/crops'
import type { FarmTile } from '../player/PlayerDoc'
import { brazilMonth, nextBrazilMonthStart } from '../time/brazilTime'
import { SEASON_SLOWEST, seasonSpeed } from './climate'
import { seasonGrowth } from './seasonGrowth'

const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
const NIGHT_CROP_MS = 4 * HOUR_MS // #326: the longest beta crop is 5 h 30
const crop = (id: string) => cropById(id)!

describe('season speed (crop-seasons.md section 3)', () => {
  it('follows the design table', () => {
    expect(seasonSpeed(crop('rabanete').climate, 'campo', 1)).toBe(1)
    // serra June, 15 °C: feijão likes 17-27, 2 °C off.
    expect(seasonSpeed(crop('feijao').climate, 'serra', 6)).toBe(0.875)
    // rio January is wet and inside tomato's range: only the rain slows it.
    expect(seasonSpeed(crop('tomate').climate, 'rio', 1)).toBe(0.875)
    // campo January, 25 °C: 1 °C over tomato's range and wet.
    expect(seasonSpeed(crop('tomate').climate, 'campo', 1)).toBeCloseTo(0.8203125)
  })

  it('never takes more than a third longer', () => {
    expect(seasonSpeed(crop('melancia').climate, 'serra', 7)).toBe(SEASON_SLOWEST)
    expect(seasonSpeed(crop('alface').climate, 'campo', 1)).toBe(SEASON_SLOWEST)
    for (const sheet of CROPS)
      for (const biome of BIOMES)
        for (const month of MONTHS) expect(seasonSpeed(sheet.climate, biome, month)).toBeGreaterThanOrEqual(0.75)
  })

  it('leaves a night crop at full speed in every biome and month', () => {
    for (const biome of BIOMES)
      for (const month of MONTHS) {
        const full = CROPS.filter((s) => s.growMs >= NIGHT_CROP_MS && seasonSpeed(s.climate, biome, month) === 1)
        expect(full.length, `${biome} month ${month}`).toBeGreaterThan(0)
      }
  })
})

describe('Brazil calendar month (UTC-3)', () => {
  it('turns the month at Brasília midnight', () => {
    const lastMarchEvening = Date.UTC(2026, 3, 1, 2, 30) // 31 March, 23:30 in Brasília
    expect(brazilMonth(lastMarchEvening)).toBe(3)
    expect(nextBrazilMonthStart(lastMarchEvening)).toBe(Date.UTC(2026, 3, 1, 3))
    expect(brazilMonth(Date.UTC(2026, 3, 1, 3))).toBe(4)
    expect(nextBrazilMonthStart(Date.UTC(2026, 11, 15))).toBe(Date.UTC(2027, 0, 1, 3))
  })
})

function wetTile(cropId: string, plantedAt: number): FarmTile {
  return {
    tilled: true,
    wetUntil: Number.POSITIVE_INFINITY,
    crop: { cropId, plantedAt, grownMs: 0, checkedAt: plantedAt },
  }
}

describe('growth with seasons', () => {
  it('grows at the month speed and counts it as slow growth', () => {
    const january = Date.UTC(2026, 0, 10, 12)
    const tile = wetTile('alface', january)
    settleGrowth(tile, crop('alface'), january + 4 * MINUTE_MS, seasonGrowth('campo'))
    expect(tile.crop!.grownMs).toBe(3 * MINUTE_MS)
    expect(tile.crop!.slowMs).toBe(3 * MINUTE_MS)
    // Care counts wet time, not growth: a slow crop kept wet is perfectly cared for.
    expect(tile.crop!.wetMs).toBe(4 * MINUTE_MS)
    expect(tile.crop!.dryMs ?? 0).toBe(0)
  })

  it('sums each month at its own speed across the turn of the month', () => {
    const turn = Date.UTC(2026, 3, 1, 3)
    const halfBefore: GrowthSpeed = {
      speedAt: (_sheet, at) => (at < turn ? 0.5 : 1),
      nextChangeAfter: (at) => (at < turn ? turn : Number.POSITIVE_INFINITY),
    }
    const tile = wetTile('algodao', turn - 2 * HOUR_MS)
    settleGrowth(tile, crop('algodao'), turn + HOUR_MS, halfBefore)
    expect(tile.crop!.grownMs).toBe(2 * HOUR_MS)
    expect(tile.crop!.slowMs).toBe(HOUR_MS)
    expect(tile.crop!.wetMs).toBe(3 * HOUR_MS)
  })

  it('stops counting at ripe', () => {
    const start = Date.UTC(2026, 0, 10, 12)
    const tile = wetTile('rabanete', start)
    settleGrowth(tile, crop('rabanete'), start + HOUR_MS, NORMAL_GROWTH)
    expect(tile.crop!.grownMs).toBe(crop('rabanete').growMs)
    expect(tile.crop!.wetMs).toBe(crop('rabanete').growMs)
  })
})
