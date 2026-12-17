import { FARM_PIECE, TOUR_STEP, createPlayerDoc, defaultStarterLook, gardenBounds, tileKey } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { tourTarget } from './tourTarget'

const NOW = Date.UTC(2026, 11, 17, 12)
const ORIGIN = { u: 10, v: 20 }
const { u0, v0, u1, v1 } = gardenBounds(ORIGIN)
/** The map tills the whole garden. */
const tilled = (u: number, v: number) => u >= u0 && u < u1 && v >= v0 && v < v1

function newDoc() {
  return createPlayerDoc({
    id: 'p',
    look: defaultStarterLook('homem'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: NOW,
  })
}

const crop = { cropId: 'rabanete', plantedAt: NOW, grownMs: 0, checkedAt: NOW }

describe("where Tio Cedinho's hand points", () => {
  it('points at an empty tilled cell of the garden to sow, never at one already sown', () => {
    const doc = newDoc()
    const first = tourTarget(TOUR_STEP.plant, doc, ORIGIN, NOW, tilled)
    expect(first?.kind).toBe('cell')
    if (first?.kind !== 'cell') return
    expect(tilled(first.u, first.v)).toBe(true)
    doc.tiles[tileKey(first.u, first.v)] = { tilled: true, wetUntil: 0, crop }
    expect(tourTarget(TOUR_STEP.plant, doc, ORIGIN, NOW, tilled)).not.toEqual(first)
    expect(tourTarget(TOUR_STEP.plant, doc, ORIGIN, NOW, () => false)).toBeNull()
  })

  it('points at the planted cell to water, and at the well while the can is empty', () => {
    const doc = newDoc()
    doc.tiles[tileKey(u0 + 1, v0)] = { tilled: true, wetUntil: 0, crop }
    expect(tourTarget(TOUR_STEP.water, doc, ORIGIN, NOW, tilled)).toEqual({ kind: 'cell', u: u0 + 1, v: v0 })
    doc.tools.canCharges = 0
    expect(tourTarget(TOUR_STEP.water, doc, ORIGIN, NOW, tilled)).toEqual({ kind: 'piece', piece: FARM_PIECE.well })
  })

  it('points at the shipping box to sell, and at nothing while the crop grows', () => {
    const doc = newDoc()
    const box = { kind: 'piece', piece: FARM_PIECE.shippingBox }
    expect(tourTarget(TOUR_STEP.ship, doc, ORIGIN, NOW, tilled)).toEqual(box)
    expect(tourTarget(TOUR_STEP.grow, doc, ORIGIN, NOW, tilled)).toBeNull()
    expect(tourTarget(TOUR_STEP.done, doc, ORIGIN, NOW, tilled)).toBeNull()
  })
})
