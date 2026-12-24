import type { Biome, SkyReading, TrailStretch } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { TRAIL_SKY } from '../constants/trail'
import { CLOUD_LIGHT } from '../constants/weather'
import { blendSkies, crossingAt, shadeAlong, skyAlong, stormAwayAt, type SkyOf } from './skyCrossing'

const DRY: SkyReading = {
  rainMm: 0,
  cloud: 0,
  temperature: 30,
  humidity: 0.4,
  windU: 4,
  windV: 0,
  fog: 0,
  storm: 0,
  dew: 0,
  frost: 0,
}
const STORM: SkyReading = { ...DRY, rainMm: 10, cloud: 1, temperature: 20, humidity: 1, windU: -4, storm: 1 }

const LONG = 60
/** Shorter than a crossing: the smallest stretch the trail builds. */
const SHORT = 18
const STRETCHES: TrailStretch[] = [
  { biome: 'serra', from: 0, to: LONG },
  { biome: 'campo', from: LONG, to: LONG + SHORT },
  { biome: 'rio', from: LONG + SHORT, to: 2 * LONG + SHORT },
]
const END = 2 * LONG + SHORT
const HALF = TRAIL_SKY.crossingTiles / 2
/** Two long stretches, and one's sky each way round. */
const TWO: TrailStretch[] = [STRETCHES[0]!, { ...STRETCHES[2]!, from: LONG, to: 2 * LONG }]
const stormIn =
  (stormy: Biome): SkyOf =>
  (biome) =>
    biome === stormy ? STORM : DRY

describe('crossingAt', () => {
  it('goes evenly from one stretch to the next over a crossing, half on each side of the border', () => {
    const shareAt = (u: number) => {
      const { north, south, share } = crossingAt(TWO, u)!
      return [north.biome, south.biome, share]
    }
    expect(shareAt(LONG - HALF)).toEqual(['serra', 'rio', 0])
    expect(shareAt(LONG - HALF / 2)).toEqual(['serra', 'rio', 0.25])
    expect(shareAt(LONG)).toEqual(['serra', 'rio', 0.5])
    expect(shareAt(LONG + HALF)).toEqual(['serra', 'rio', 1])
  })

  it('never jumps along the whole trail, and leaves even the shortest stretch its own sky at its middle', () => {
    const campo = (u: number) => {
      const { north, south, share } = crossingAt(STRETCHES, u)!
      return (north.biome === 'campo' ? 1 - share : 0) + (south.biome === 'campo' ? share : 0)
    }
    expect(campo(LONG + SHORT / 2)).toBe(1)
    for (let u = 0; u < END; u += 0.25) expect(Math.abs(campo(u + 0.25) - campo(u))).toBeLessThan(0.05)
  })

  it('keeps the end stretches to themselves out to the ends of the trail and past them', () => {
    for (const u of [-5, 0]) expect(crossingAt(STRETCHES, u)).toMatchObject({ north: { biome: 'serra' }, share: 0 })
    for (const u of [END, END + 5])
      expect(crossingAt(STRETCHES, u)).toMatchObject({ south: { biome: 'rio' }, share: 0 })
  })
})

describe('blendSkies', () => {
  it('brings the clouds before the rain and the storm, the same walked either way', () => {
    const start = blendSkies(DRY, STORM, TRAIL_SKY.rainAfter)
    expect(start).toMatchObject({ rainMm: 0, storm: 0, cloud: TRAIL_SKY.rainAfter })
    const middle = blendSkies(DRY, STORM, 0.65)
    expect(middle.rainMm).toBeCloseTo(5)
    expect(middle.temperature).toBeCloseTo(23.5)
    expect(blendSkies(STORM, DRY, 0.35)).toEqual(middle)
  })

  it('never thins a rain that falls on both sides', () => {
    for (const share of [0.1, 0.3, 0.5, 0.9]) {
      expect(blendSkies({ ...DRY, rainMm: 3 }, STORM, share).rainMm).toBeGreaterThanOrEqual(3)
    }
  })
})

describe('skyAlong', () => {
  it("is the stretch's own reading, untouched, away from its borders", () => {
    const told: Partial<Record<Biome, SkyReading>> = { serra: DRY, campo: { ...DRY }, rio: STORM }
    const at = (u: number) => skyAlong(STRETCHES, (biome) => told[biome], u)
    expect(at(1)).toBe(DRY)
    expect(at(LONG + SHORT / 2)).toBe(told.campo)
    expect(at(END - 1)).toBe(STORM)
  })
})

describe('shadeAlong', () => {
  const { shade, stormLight } = TRAIL_SKY

  it('comes over the dry side before the first drops, the same from north or south, and is whole past the border', () => {
    const southStorm = (u: number) => shadeAlong(TWO, stormIn('rio'), u)!
    const northStorm = (u: number) => shadeAlong(TWO, stormIn('serra'), u)!
    expect(southStorm(LONG - shade.ahead)).toEqual({ cloud: 0, storm: 0 })
    expect(southStorm(LONG + shade.within)).toEqual({ cloud: CLOUD_LIGHT.storm, storm: stormLight })
    let firstDrops = LONG - HALF
    while (!skyAlong(TWO, stormIn('rio'), firstDrops)!.rainMm) firstDrops += 0.25
    expect(southStorm(firstDrops).storm).toBeGreaterThan(stormLight / 3)
    expect(northStorm(2 * LONG - firstDrops).storm).toBeCloseTo(southStorm(firstDrops).storm)
  })

  it('never jumps along the trail, not even over the shortest stretch between two storms', () => {
    const stormAt = (u: number) => shadeAlong(STRETCHES, (biome) => (biome === 'campo' ? DRY : STORM), u)!.storm
    expect(stormAt(LONG + SHORT / 2)).toBe(0)
    for (let u = 0; u < END; u += 0.25) expect(Math.abs(stormAt(u + 0.25) - stormAt(u))).toBeLessThan(0.05)
  })
})

describe('stormAwayAt', () => {
  const inRio = (biome: Biome) => biome === 'rio'
  it('is overhead past the crossing, farther the farther back one stands, and unheard beyond its reach', () => {
    const overhead = LONG + SHORT + SHORT / 2
    expect(stormAwayAt(STRETCHES, inRio, END)).toBe(0)
    expect(stormAwayAt(STRETCHES, inRio, overhead)).toBe(0)
    expect(stormAwayAt(STRETCHES, inRio, overhead - TRAIL_SKY.thunderTiles / 2)).toBeCloseTo(0.5)
    expect(stormAwayAt(STRETCHES, inRio, overhead - TRAIL_SKY.thunderTiles)).toBeUndefined()
    expect(stormAwayAt(STRETCHES, () => false, END)).toBeUndefined()
  })
})
