import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { DAY_MS, HOUR_MS } from '../constants/time'
import { MAP_ID } from '../maps/mapIds'
import { createPlayerDoc } from '../player/createPlayerDoc'
import type { PlayerDoc } from '../player/PlayerDoc'
import { dayIncomeAt } from '../progress/dayIncome'
import { newestSeedReisPerEnergy } from '../progress/sideWork'
import { ACUPUNCTURE, ACUPUNCTURE_REFUSAL, acupunctureEnergy, acupuncturePrice, takeAcupuncture } from './acupuncture'

const now = Date.parse('2026-12-28T12:00:00-03:00')
const LEVELS = Array.from({ length: 70 }, (_, i) => i + 1)
/** From here on réis pile up: the crops' ladder has ended, the income has not. */
const LATE_GAME = LEVELS.filter((level) => level >= 25)

function patient(level = 20, reis = 10_000) {
  const doc = createPlayerDoc({
    id: 'bia',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sitio', biome: 'campo', world: { x: 2, y: 5 } },
    spawn: { mapId: MAP_ID.clinic, x: 1.65, y: 2.85 },
    now,
  })
  doc.progress.level = level
  doc.wallet.reis = reis
  doc.energy = { current: 40, max: 100, updatedAt: now, sleep: null }
  return doc
}

const copy = (doc: PlayerDoc): PlayerDoc => JSON.parse(JSON.stringify(doc))

describe('the price of a session', () => {
  it('leaves the farmer a gain at every Nível, about the same share of what the first energy earns', () => {
    for (const level of LEVELS) {
      const share = acupuncturePrice(level) / (newestSeedReisPerEnergy(level) * ACUPUNCTURE.energy)
      expect(share, `Nível ${level}`).toBeGreaterThan(0.18)
      expect(share, `Nível ${level}`).toBeLessThan(0.27)
    }
  })

  it('never goes down as the farmer grows, and is never free money late in the game', () => {
    const prices = LEVELS.map(acupuncturePrice)
    expect([...prices].sort((a, b) => a - b)).toEqual(prices)
    // The most it could bring, with a plot waiting for every point: with one garden hardly any does (docs/design/acupuntura.md).
    for (const level of LATE_GAME) {
      const gain = newestSeedReisPerEnergy(level) * acupunctureEnergy(level) - acupuncturePrice(level)
      expect(gain / dayIncomeAt(level), `Nível ${level}`).toBeLessThan(0.25)
    }
  })
})

describe('a session of acupuncture', () => {
  it('gives more for the same price once the kitchen opens, never before (Lucas 2027-01-01)', () => {
    for (const [level, energy] of [
      [1, 20],
      [14, 20],
      [15, 50],
      [66, 50],
    ] as const) {
      const doc = patient(level)
      takeAcupuncture(doc, now)
      expect(doc.energy.current, `Nível ${level}`).toBe(40 + energy)
    }
  })

  it('takes the price and gives the energy once a Brasília day', () => {
    const doc = patient()
    const charge = acupuncturePrice(20)
    expect(takeAcupuncture(doc, now)).toEqual({ charge })
    expect(doc.energy.current).toBe(40 + acupunctureEnergy(20))
    expect(doc.wallet.reis).toBe(10_000 - charge)

    const after = copy(doc)
    expect(takeAcupuncture(doc, now + HOUR_MS)).toEqual({ refusal: ACUPUNCTURE_REFUSAL.usedToday })
    expect(doc).toEqual(after)
    const midnight = now + DAY_MS / 2
    Object.assign(doc.energy, { current: 40, updatedAt: midnight })
    expect(takeAcupuncture(doc, midnight)).toEqual({ charge })
  })

  it('never sells energy that does not fit in the bar, nor on credit', () => {
    const rested = patient()
    rested.energy.current = rested.energy.max - acupunctureEnergy(20) + 1
    const poor = patient(20, acupuncturePrice(20) - 1)
    for (const [doc, refusal] of [
      [rested, ACUPUNCTURE_REFUSAL.energyFull],
      [poor, ACUPUNCTURE_REFUSAL.noMoney],
    ] as const) {
      const before = copy(doc)
      expect(takeAcupuncture(doc, now)).toEqual({ refusal })
      expect(doc).toEqual(before)
    }
  })
})
