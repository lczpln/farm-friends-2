import { describe, expect, it } from 'vitest'
import { brejoTideAt } from '@ff2/shared'
import { FloodPass, threshold } from './floodFinish'
import { WaveBands, bankLimit, waveHeight, waveSpan } from './waveBands'

describe('wave picture', () => {
  it('covers every column once at fractional zoom, wrapping even across negative coordinates', () => {
    const bands = new WaveBands()
    const left = -273.625
    const width = 390 / (390 / 360)
    for (const time of [0, 115, 700, 1450, 2370, 3960]) {
      bands.update(left, width, 650.375, time)
      expect(bands.count).toBeLessThan(width / 8)
      let cursor = Math.floor(left)
      let prev
      for (const band of bands.runs.slice(0, bands.count)) {
        expect(band.x).toBe(cursor)
        expect(band.start).toBe(0)
        expect(band.end).toBe(waveHeight)
        expect(band.source + band.width).toBeLessThanOrEqual(waveSpan)
        if (prev) {
          expect(band.source).toBe((prev.source + prev.width) % waveSpan)
          expect(Math.abs(band.top - prev.top)).toBeLessThanOrEqual(1)
        }
        cursor += band.width
        prev = band
      }
      expect(cursor).toBe(Math.ceil(left + width))
    }
  })

  it('preserves the outer cut and the projecting threshold to the last world pixel', () => {
    const bands = new WaveBands()
    expect(bankLimit(threshold.x)).toBe(threshold.y + 16)
    for (const y of [threshold.y - 30, threshold.y, threshold.y + 75]) {
      bands.update(threshold.x - 90, 180, y, 420)
      const end = new Map<number, number>()
      for (const band of bands.runs.slice(0, bands.count)) {
        for (let x = band.x; x < band.x + band.width; x++) end.set(x, band.top + band.end)
      }
      for (const [x, bottom] of end) {
        expect(bottom).toBeLessThanOrEqual(bankLimit(x + 0.5) + 0.5)
      }
      expect(end.has(threshold.x)).toBe(true)
    }
    // The diagonal bank extends further down on the right than the threshold itself.
    bands.update(threshold.x - 90, 180, bankLimit(threshold.x + 90) + waveHeight, 0)
    expect(bands.count).toBe(0)
  })

  it('retains fractional movement all the way to the threshold and during server acknowledgement', () => {
    const close = Date.parse('2026-12-28T15:00:00-03:00')
    const pass = new FloodPass()
    const bands = new WaveBands()
    let previous = 0
    for (let ms = -66000; ms <= 2000; ms += 100) {
      const time = close + ms
      pass.advance(brejoTideAt(time), time)
      bands.update(threshold.x, 1, pass.y - 6, 0)
      const top = bands.runs[0]!.top
      if (previous) expect(top - previous).toBeCloseTo(512 / 5400, 9)
      previous = top
    }
    expect(bands.runs).toHaveLength(1)
  })
})
