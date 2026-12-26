import type { SkyReading } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import type { SkyHour } from '../ui/hud/skyIcon'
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

const NOON: SkyHour = { minute: 12 * 60, moonPhase: 'cheia' }
const NIGHT: SkyHour = { minute: 22 * 60, moonPhase: 'cheia' }

describe('the biome sign weather line (#337)', () => {
  it('names the sky as the weather look reads it, with its icon and the whole temperature', () => {
    expect(weatherLine(CLEAR, NOON)).toEqual({ icon: 'sol', text: 'Céu limpo · 21°' })
    expect(weatherLine({ ...CLEAR, rainMm: 3, storm: 1, temperature: -0.4 }, NOON).text).toBe('Tempestade · 0°')
  })

  it('shows the night icon of the same sky after dusk, a clear one with the moon in its phase', () => {
    expect(weatherLine(CLEAR, NIGHT).icon).toBe('lua-cheia')
    expect(weatherLine({ ...CLEAR, rainMm: 3 }, NIGHT).icon).toBe('chuva-noite')
  })
})
