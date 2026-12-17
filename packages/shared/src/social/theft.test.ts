import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { THEFT } from '../constants/theft'
import { DAY_MS } from '../constants/time'
import { GROUND_TERRAIN } from '../ground/constants'
import { Ground } from '../ground/Ground'
import { GroundTileset } from '../ground/GroundTileset'
import { makeTestTilesetData } from '../ground/testTileset'
import { countOf } from '../inventory/inventory'
import { fillBag } from '../inventory/testBag'
import { cropById } from '../items/catalogue'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { tileKey, type PlayerDoc } from '../player/PlayerDoc'
import { buySeed, harvestPlot, plantSeed, tillPlot, waterPlot, type FarmContext } from '../farming/plots'
import { canSpare, checkTheft, readTheftNote, receiveStolen, robPlot, THEFT_REFUSAL, type StolenUnit } from './theft'

// Past the owner's first days (they are protected for NEWBIE_STEAL_PROTECTION_DAYS from T0).
const T0 = Date.UTC(2026, 11, 6, 12)
const LATER = T0 + 10 * DAY_MS
const tileset = new GroundTileset(makeTestTilesetData(Object.values(GROUND_TERRAIN)))

function player(id: string): PlayerDoc {
  return createPlayerDoc({
    id,
    look: defaultStarterLook('mulher'),
    farm: { name: `Sítio ${id}`, biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: T0,
  })
}

/** The owner's farm with a ripe crop on (u, 1) for every crop given, watered all the way. */
function ripeFarm(crops: string[], now = LATER, random?: () => number): FarmContext {
  const doc = player('dona')
  doc.wallet.reis = 1000
  const ctx: FarmContext = { doc, ground: new Ground(tileset, 8, 8), now: now - DAY_MS, random }
  crops.forEach((id, index) => {
    const sheet = cropById(id)!
    buySeed(doc, sheet.seedId, 1)
    tillPlot(ctx, index, 1)
    plantSeed(ctx, index, 1, sheet.seedId)
    waterPlot(ctx, index, 1)
  })
  return { ...ctx, now }
}

const rob = (ctx: FarmContext, u = 0, away = false) => robPlot(ctx, u, 1, 'Rosa', away)

describe('crop theft between friends (#191)', () => {
  it('gives the thief the stars the owner would have harvested, and the owner keeps the rest', () => {
    const dice = () => 0.04
    const robbed = ripeFarm(['rabanete'], LATER, dice)
    const kept = ripeFarm(['rabanete'], LATER, dice)
    const unit = rob(robbed) as StolenUnit
    const owners = harvestPlot(kept, 0, 1)
    expect(owners).toMatchObject({ itemId: 'rabanete' })
    expect(unit).toEqual({ itemId: 'rabanete', qty: THEFT.units, quality: (owners as StolenUnit).quality })

    const thief = player('ladra')
    receiveStolen(thief, unit, LATER)
    expect(countOf(thief.inventory, 'rabanete', unit.quality)).toBe(1)
    // The robbed owner harvests a unit less.
    expect(harvestPlot(robbed, 0, 1)).toMatchObject({ qty: cropById('rabanete')!.units - THEFT.units })
  })

  it('takes once per ripening and never the last unit', () => {
    const ctx = ripeFarm(['rabanete', 'alface'])
    expect(rob(ctx, 0)).toMatchObject({ itemId: 'rabanete' })
    expect(canSpare(ctx.doc.tiles[tileKey(0, 1)]!.crop!)).toBe(false)
    expect(rob(ctx, 0)).toBe(THEFT_REFUSAL.nothingToSpare)
    // Lettuce gives one unit: nothing to spare.
    expect(rob(ctx, 1)).toBe(THEFT_REFUSAL.nothingToSpare)
  })

  it("refuses a thief whose Bolsa is full, leaving the owner's plot untouched (#410)", () => {
    const ctx = ripeFarm(['rabanete'])
    const thief = player('ladra')
    fillBag(thief)
    expect(checkTheft(ctx, thief, 0, 1)).toBe(THEFT_REFUSAL.bagFull)
    expect(ctx.doc.tiles[tileKey(0, 1)]!.crop!.stolen ?? 0).toBe(0)
  })

  it('refuses an unripe plot', () => {
    const ctx = ripeFarm(['tomate'])
    expect(checkTheft({ ...ctx, now: LATER - DAY_MS }, player('ladra'), 0, 1)).toBe(THEFT_REFUSAL.notRipe)
  })

  it('protects a player in their first days', () => {
    const ctx = ripeFarm(['rabanete'], T0 + 2 * DAY_MS)
    expect(checkTheft(ctx, player('ladra'), 0, 1)).toBe(THEFT_REFUSAL.newcomer)
    expect(rob(ctx)).toBe(THEFT_REFUSAL.newcomer)
  })

  it('holds the daily caps: suffered per owner, taken per thief, both new the next day', () => {
    const ctx = ripeFarm(['rabanete', 'rabanete', 'rabanete', 'rabanete'])
    for (let u = 0; u < THEFT.perVictimDay; u++) expect(rob(ctx, u)).toMatchObject({ itemId: 'rabanete' })
    expect(checkTheft(ctx, player('ladra'), 3, 1)).toBe(THEFT_REFUSAL.victimLimit)
    expect(checkTheft({ ...ctx, now: LATER + DAY_MS }, player('ladra'), 3, 1)).toBeNull()

    const thief = player('ladra')
    const unit = { itemId: 'rabanete', qty: 1, quality: 0 }
    for (let n = 0; n < THEFT.perThiefDay; n++) receiveStolen(thief, unit, LATER)
    const fresh = ripeFarm(['rabanete'])
    expect(checkTheft(fresh, thief, 0, 1)).toBe(THEFT_REFUSAL.thiefLimit)
    expect(checkTheft({ ...fresh, now: LATER + DAY_MS }, thief, 0, 1)).toBeNull()
  })

  it('notes thefts for Danilo only while the owner is away, one line per thief and crop', () => {
    const ctx = ripeFarm(['rabanete', 'rabanete', 'rabanete'])
    rob(ctx, 0, false)
    expect(ctx.doc.steal.robbed).toEqual([])
    rob(ctx, 1, true)
    rob(ctx, 2, true)
    expect(ctx.doc.steal.robbed).toEqual([{ name: 'Rosa', itemId: 'rabanete', qty: 2 }])
    readTheftNote(ctx.doc)
    expect(ctx.doc.steal.robbed).toEqual([])
  })
})
