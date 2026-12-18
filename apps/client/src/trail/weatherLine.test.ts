import type { SkyReading } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { weatherLine } from './weatherLine'

const CLEAR: SkyReading = {
  rainMm: 0,
  cloud: 0,
  temperature: 20.6,
  humidity: 0.5,
  windU: 0,
  windV: 0,
  fog: 0,
  storm: 0,
  dew: 0,
  frost: 0,
}

describe('the biome sign weather line (#337)', () => {
  it('names the sky as the weather look reads it, with its icon and the whole temperature', () => {
    expect(weatherLine(CLEAR, true)).toEqual({ icon: 'sol', text: 'Céu limpo · 21°' })
    expect(weatherLine({ ...CLEAR, rainMm: 3, storm: 1, temperature: -0.4 }, true).text).toBe('Tempestade · 0°')
  })

  it('shows the night icon of the same sky after dusk', () => {
    expect(weatherLine(CLEAR, false).icon).toBe('lua')
    expect(weatherLine({ ...CLEAR, rainMm: 3 }, false).icon).toBe('chuva-noite')
  })
})
