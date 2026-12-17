import { describe, expect, it } from 'vitest'
import { MINUTE_MS } from '../constants/time'
import type { EnergyState } from '../player/PlayerDoc'
import { energyAt, fitEnergyBar, maxEnergyForLevel, msUntilEnergy, settleEnergy, spendEnergy } from './energy'

const T0 = Date.UTC(2026, 11, 6, 12)
const state = (current: number, sleep: EnergyState['sleep'] = null): EnergyState => ({
  current,
  max: 100,
  updatedAt: T0,
  sleep,
})

describe('energy', () => {
  it('regenerates 0.5 per minute awake, day or night, up to the bar', () => {
    expect(energyAt(state(50), T0 + 10 * MINUTE_MS)).toBe(55)
    expect(energyAt(state(50), T0 + 12 * 60 * MINUTE_MS)).toBe(100)
  })

  it('regenerates 1 per minute times the bed while asleep', () => {
    expect(energyAt(state(0, { bedTier: 0, since: T0 }), T0 + 10 * MINUTE_MS)).toBeCloseTo(11)
    expect(energyAt(state(0, { bedTier: 3, since: T0 }), T0 + 10 * MINUTE_MS)).toBeCloseTo(20)
  })

  it('spends only when the bar holds the cost', () => {
    const s = state(1.5)
    expect(spendEnergy(s, 2, T0)).toBe(false)
    expect(spendEnergy(s, 2, T0 + MINUTE_MS)).toBe(true)
    expect(s.current).toBeCloseTo(0)
    expect(s.updatedAt).toBe(T0 + MINUTE_MS)
  })

  it('settles without going back in time', () => {
    const s = state(10)
    settleEnergy(s, T0 - MINUTE_MS)
    expect(s.updatedAt).toBe(T0)
  })

  it('says how long until a cost is affordable', () => {
    expect(msUntilEnergy(state(0), 2, T0)).toBe(4 * MINUTE_MS)
    expect(msUntilEnergy(state(5), 2, T0)).toBe(0)
  })

  it('grows the bar 5 every 5 levels', () => {
    expect(maxEnergyForLevel(1)).toBe(100)
    expect(maxEnergyForLevel(5)).toBe(105)
    expect(maxEnergyForLevel(23)).toBe(120)
    expect(maxEnergyForLevel(40)).toBe(140)
  })

  it('grows only 1 every 5 levels past 150 at Nível 50, with no cap', () => {
    expect(maxEnergyForLevel(49)).toBe(145)
    expect(maxEnergyForLevel(50)).toBe(150)
    expect(maxEnergyForLevel(54)).toBe(150)
    expect(maxEnergyForLevel(55)).toBe(151)
    expect(maxEnergyForLevel(60)).toBe(152)
    expect(maxEnergyForLevel(75)).toBe(155)
    expect(maxEnergyForLevel(100)).toBe(160)
  })

  it('shrinks the bar of an old save above the new rule and clamps what it holds', () => {
    const s = { current: 200, max: 200, updatedAt: T0, sleep: null }
    fitEnergyBar(s, 100, T0)
    expect(s).toMatchObject({ current: 160, max: 160 })
  })

  it('fits the bar to a new level and keeps regenerating into the new room', () => {
    const s = state(100)
    fitEnergyBar(s, 5, T0 + 60 * MINUTE_MS)
    expect(s).toMatchObject({ current: 100, max: 105, updatedAt: T0 + 60 * MINUTE_MS })
    expect(energyAt(s, T0 + 70 * MINUTE_MS)).toBe(105)
  })
})
