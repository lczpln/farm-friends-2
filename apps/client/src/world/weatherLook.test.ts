import type { SkyReading } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { FOG, FROST, RAIN_DROPS, RAIN_RATE, WEATHER_KIND } from '../constants/weather'
import {
  dropCountOf,
  firefliesOutIn,
  fogEdgeShare,
  frostShareAt,
  rimeShareOf,
  weatherKindOf,
  wetSweepOf,
  vaneFrame,
  windOnScreen,
} from './weatherLook'

const CLEAR: SkyReading = {
  rainMm: 0,
  cloud: 0,
  temperature: 22,
  humidity: 0.5,
  windU: 0,
  windV: 0,
  fog: 0,
  storm: 0,
  dew: 0,
  frost: 0,
}

describe('wetSweepOf', () => {
  it('turns every plot exactly once, spread over the span', () => {
    const cells = Array.from({ length: 40 }, (_, i) => ({ u: i % 8, v: Math.floor(i / 8) }))
    let seed = 7
    const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
    const sweep = wetSweepOf(cells, 3000, random)
    expect(sweep).toHaveLength(cells.length)
    expect(new Set(sweep.map(({ cell }) => cell))).toEqual(new Set(cells))
    const delays = sweep.map(({ delayMs }) => delayMs)
    expect(Math.min(...delays)).toBe(0)
    expect(Math.max(...delays)).toBe(3000)
    // Never all at once: no two plots turn together.
    expect(new Set(delays).size).toBe(cells.length)
  })
})

describe('dropCountOf', () => {
  it('follows the rain rate: none dry, more as it rains harder, capped', () => {
    expect(dropCountOf(0)).toBe(0)
    expect(dropCountOf(WEATHER_KIND.rainFromMm / 2)).toBe(0)
    const rates = [0.5, 1, 2, 4, 8]
    const counts = rates.map(dropCountOf)
    for (let i = 1; i < counts.length; i++) expect(counts[i]!).toBeGreaterThan(counts[i - 1]!)
    expect(dropCountOf(RAIN_DROPS.fullAtMm * 3)).toBe(RAIN_DROPS.max)
  })
})

describe('firefliesOutIn', () => {
  it('keeps them all out in the dry, fewer in a drizzle and none from medium rain on', () => {
    expect(firefliesOutIn(0)).toBe(1)
    const drizzle = firefliesOutIn(dropCountOf(RAIN_RATE.medium / 2))
    expect(drizzle).toBeGreaterThan(0)
    expect(drizzle).toBeLessThan(1)
    expect(firefliesOutIn(dropCountOf(RAIN_RATE.medium))).toBe(0)
    expect(firefliesOutIn(RAIN_DROPS.max)).toBe(0)
  })
})

describe('weatherKindOf', () => {
  it('names the sky: storm over rain over frost over fog over cloud', () => {
    expect(weatherKindOf(CLEAR)).toBe('limpo')
    expect(weatherKindOf({ ...CLEAR, cloud: 0.4 })).toBe('poucas-nuvens')
    expect(weatherKindOf({ ...CLEAR, cloud: 0.8 })).toBe('nublado')
    expect(weatherKindOf({ ...CLEAR, cloud: 0.8, rainMm: 2 })).toBe('chuva')
    expect(weatherKindOf({ ...CLEAR, cloud: 1, rainMm: 12, storm: 1 })).toBe('tempestade')
    expect(weatherKindOf({ ...CLEAR, fog: 1 })).toBe('neblina')
    expect(weatherKindOf({ ...CLEAR, fog: 1, frost: 1 })).toBe('geada')
  })
})

describe('the sky on screen', () => {
  it('blows an east wind right and down the iso screen', () => {
    const wind = windOnScreen({ ...CLEAR, windU: 2 })
    expect(wind.x).toBeGreaterThan(0)
    expect(wind.y).toBeGreaterThan(0)
    expect(windOnScreen(CLEAR)).toEqual({ x: 0, y: 0 })
  })

  it('keeps the fog thin over the middle of the view, full at its edges', () => {
    const view = { x: 100, y: 50, width: 400, height: 800 }
    expect(fogEdgeShare(300, 450, view)).toBeCloseTo(FOG.centreShare)
    expect(fogEdgeShare(100, 450, view)).toBe(1)
    expect(fogEdgeShare(300, 50 + 800 * 0.9, view)).toBeGreaterThan(fogEdgeShare(300, 50 + 800 * 0.6, view))
  })

  it('lays rime in patches and melts the thin ones before the shade', () => {
    expect(rimeShareOf(FROST.patchFrom - 0.01, 1)).toBe(0)
    expect(rimeShareOf(FROST.patchFrom, 1)).toBe(1)
    expect(rimeShareOf(1.2, 1)).toBe(1)
    // Half melted: the thinnest patch is gone, the shade still full.
    expect(rimeShareOf(FROST.patchFrom + 0.05, 0.5)).toBe(0)
    expect(rimeShareOf(1.2, 0.5)).toBe(1)
  })

  it('melts the rime by 9h', () => {
    expect(frostShareAt(1, 6 * 60)).toBe(1)
    expect(frostShareAt(1, 8 * 60)).toBeCloseTo(0.5)
    expect(frostShareAt(1, 9 * 60)).toBe(0)
  })
})

it('points the vane to the four wind directions on the twelve-frame strip', () => {
  expect(vaneFrame({ windU: 1, windV: 0 })).toBe(11)
  expect(vaneFrame({ windU: 0, windV: 1 })).toBe(8)
  expect(vaneFrame({ windU: -1, windV: 0 })).toBe(5)
  expect(vaneFrame({ windU: 0, windV: -1 })).toBe(2)
})
