import { FARM_PIECE, TOUR_STEP, createPlayerDoc, defaultStarterLook, gardenBounds, tileKey } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { tourTarget } from './tourTarget'

const NOW = Date.UTC(2026, 11, 17, 12)
const ORIGIN = { u: 10, v: 20 }
const { u0, v0 } = gardenBounds(ORIGIN)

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
  it('points at a grass cell inside the garden to till, then at the tilled one to sow', () => {
    const doc = newDoc()
    const till = tourTarget(TOUR_STEP.till, doc, ORIGIN, NOW)
    expect(till).toMatchObject({ kind: 'cell' })
    if (till?.kind !== 'cell') return
    expect(till.u).toBeGreaterThanOrEqual(u0)
    expect(till.v).toBeGreaterThanOrEqual(v0)
    doc.tiles[tileKey(u0, v0)] = { tilled: true, wetUntil: 0, crop: null }
    expect(tourTarget(TOUR_STEP.plant, doc, ORIGIN, NOW)).toEqual({ kind: 'cell', u: u0, v: v0 })
  })

  it('points at the planted cell to water, and at the well while the can is empty', () => {
    const doc = newDoc()
    doc.tiles[tileKey(u0 + 1, v0)] = { tilled: true, wetUntil: 0, crop }
    expect(tourTarget(TOUR_STEP.water, doc, ORIGIN, NOW)).toEqual({ kind: 'cell', u: u0 + 1, v: v0 })
    doc.tools.canCharges = 0
    expect(tourTarget(TOUR_STEP.water, doc, ORIGIN, NOW)).toEqual({ kind: 'piece', piece: FARM_PIECE.well })
  })

  it('points at the shipping box to sell, and at nothing while the crop grows', () => {
    const doc = newDoc()
    expect(tourTarget(TOUR_STEP.ship, doc, ORIGIN, NOW)).toEqual({ kind: 'piece', piece: FARM_PIECE.shippingBox })
    expect(tourTarget(TOUR_STEP.grow, doc, ORIGIN, NOW)).toBeNull()
    expect(tourTarget(TOUR_STEP.done, doc, ORIGIN, NOW)).toBeNull()
  })
})
