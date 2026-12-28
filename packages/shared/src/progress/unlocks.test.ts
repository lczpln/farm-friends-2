import { describe, expect, it } from 'vitest'
import { DECORATION, isDecorationAtCarpentry } from '../decoration'
import { FENCE_ITEM } from '../constants/fence'
import { ENERGY_MAX_STEP, ENERGY_MAX_STEP_AFTER_CAP } from '../energy/energy'
import { GARDEN_STEPS } from '../farming/garden'
import { CROPS, STEADY_CROPS } from '../items/crops'
import { levelUnlocks } from './unlocks'

describe('Tio’s decoration badge', () => {
  const badges = (from: number, to: number, now?: number | ((level: number) => number)) =>
    levelUnlocks(from, to, now)
      .filter((unlock) => unlock.kind === 'decoration')
      .map((unlock) => unlock.pieceIds)

  it('shows one badge alone or alongside the other unlocks', () => {
    expect(badges(1, 2)).toEqual([['canteiro-de-margaridas']])
    expect(badges(11, 12)).toEqual([])
    expect(badges(13, 14)).toEqual([['pilha-de-lenha']])
    expect(badges(37, 38)).toEqual([['varal-de-roupas']])
    expect(badges(45, 47)).toEqual([['balanco-de-pneu', 'mesa-com-toalha-xadrez']])
  })

  it('sorts seasonal pieces by unlock level and keeps the last icon current across a jump', () => {
    const fence = [FENCE_ITEM.run, FENCE_ITEM.gate]
    const opening = Date.UTC(2026, 11, 1, 3)
    expect(badges(3, 5, opening - 1)).toEqual([[...fence, 'placa-com-nome']])
    expect(badges(3, 5, (level) => (level === 4 ? opening - 1 : opening))).toEqual([[...fence, 'placa-com-nome']])
    expect(badges(3, 5, opening)).toEqual([[...fence, 'guirlanda', 'placa-com-nome']])
    expect(badges(3, 4, Date.UTC(2027, 0, 7, 3))).toEqual([[...fence]])
    expect(badges(4, 5, Date.UTC(2026, 5, 15))).toEqual([['placa-com-nome', 'bandeirinhas']])
  })

  it('matches each Nível of Tio’s catalogue year-round without fair pieces', () => {
    for (const month of [1, 3, 5, 11]) {
      const now = Date.UTC(2026, month, 15)
      for (let level = 2; level <= 60; level++) {
        const ids = DECORATION.filter((p) => p.nivel === level && isDecorationAtCarpentry(p, now)).map((p) => p.id)
        expect(badges(level - 1, level, now), `month ${month + 1}, Nível ${level}`).toEqual(ids.length ? [ids] : [])
      }
      const [all] = badges(1, 60, now)
      expect(all!.some((id) => DECORATION.some((p) => p.id === id && p.fairOnly))).toBe(false)
    }
  })
})

describe('level unlocks', () => {
  it('lists seeds, fishing, energy growth and the garden in order', () => {
    expect(levelUnlocks(4, 5)).toEqual([
      { kind: 'seed', seedId: 'semente-rucula' },
      { kind: 'seed', seedId: 'semente-melancia' },
      { kind: 'seed', seedId: 'semente-painco' },
      { kind: 'bait', baitId: 'massa' },
      { kind: 'decoration', pieceIds: ['placa-com-nome'] },
      { kind: 'energy', amount: ENERGY_MAX_STEP },
      { kind: 'plot', steps: 1 },
    ])
  })

  it('opens fishing gear and water once, skipping starting items, letters and post-beta gear', () => {
    const fishing = (from: number, to: number) =>
      levelUnlocks(from, to).filter((u) => u.kind === 'rod' || u.kind === 'bait' || u.kind === 'spot')
    const bronze = { kind: 'rod', rodId: 'bronze' }
    const silver = { kind: 'rod', rodId: 'prata' }
    const dough = { kind: 'bait', baitId: 'massa' }
    const live = { kind: 'bait', baitId: 'isca-viva' }
    const lure = { kind: 'bait', baitId: 'isca-tucunare' }
    const goodBait = { kind: 'bait', baitId: 'isca-boa' }
    expect(fishing(7, 8)).toEqual([])
    expect(fishing(11, 12)).toEqual([bronze])
    expect(fishing(9, 10)).toEqual([live])
    expect(fishing(17, 18)).toEqual([goodBait, lure])
    expect(fishing(23, 24)).toEqual([silver])
    expect(fishing(1, 24)).toEqual([bronze, silver, dough, live, goodBait, lure])
    expect(fishing(0, 60)).toEqual([bronze, silver, dough, live, goodBait, lure])
  })

  it('is empty for a level that opens nothing', () => {
    expect(levelUnlocks(36, 37)).toEqual([])
  })

  it('opens the garden at every fence step level and nowhere else', () => {
    for (let level = 2; level <= 40; level++) {
      const opens = levelUnlocks(level - 1, level).some((u) => u.kind === 'plot')
      expect(opens, `Nível ${level}`).toBe(GARDEN_STEPS.some((step) => step.level === level))
    }
    expect(GARDEN_STEPS.map((step) => step.level)).toEqual([5, 12, 22, 35])
  })

  it('shows the energy step shrinking past the soft cap', () => {
    expect(levelUnlocks(49, 50)).toContainEqual({ kind: 'energy', amount: ENERGY_MAX_STEP })
    expect(levelUnlocks(54, 55)).toContainEqual({ kind: 'energy', amount: ENERGY_MAX_STEP_AFTER_CAP })
  })

  it('adds up several levels at once', () => {
    const unlocked = levelUnlocks(4, 11)
    const seeds = unlocked.flatMap((u) => (u.kind === 'seed' ? [u.seedId] : []))
    expect(seeds).toEqual(CROPS.filter((c) => c.unlockLevel > 4 && c.unlockLevel <= 11).map((c) => c.seedId))
    expect(seeds.filter((id) => STEADY_CROPS.some((c) => c.seedId === id))).toEqual([
      'semente-melancia',
      'semente-cenoura',
      'semente-amendoim',
      'semente-girassol',
    ])
    expect(unlocked.at(-2)).toEqual({ kind: 'energy', amount: 2 * ENERGY_MAX_STEP })
    expect(unlocked.at(-1)).toEqual({ kind: 'plot', steps: 1 })
  })
})
