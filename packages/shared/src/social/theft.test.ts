import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { newBarnAnimal, milkAnimal } from '../barn/barn'
import { newHen, takeEgg } from '../coop/coop'
import { executeFarmCommand, replayFarmCommand } from '../commands/farmState'
import { THEFT } from '../constants/theft'
import { DAY_MS } from '../constants/time'
import { GROUND_TERRAIN } from '../ground/constants'
import { Ground } from '../ground/Ground'
import { GroundTileset } from '../ground/GroundTileset'
import { makeTestTilesetData } from '../ground/testTileset'
import { pendingLoot, hasFreeBagSlot, fitsInBag } from '../inventory/bag'
import { INVENTORY } from '../constants/inventory'
import { countOf, removeItem } from '../inventory/inventory'
import { fillBag } from '../inventory/testBag'
import { cropById } from '../items/catalogue'
import { treeForFrame } from '../items/treeSapling'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { tileKey, type PlayerDoc } from '../player/PlayerDoc'
import { FARM_REFUSAL, buySeed, harvestPlot, plantSeed, tillPlot, waterPlot, type FarmContext } from '../farming/plots'
import {
  finishTheftVisit,
  recoverStolen,
  blockThefts,
  theftWait,
  wasCaught,
  canSpare,
  checkTheft,
  readTheftNote,
  receiveStolen,
  robPlot,
  robNest,
  robMilk,
  robTree,
  THEFT_REFUSAL,
  theftCapacity,
  theftOutlook,
  theftOutlookOn,
  victimDayLimit,
  type RobbedFarm,
  type StolenUnit,
} from './theft'
import { BRAZIL_UTC_OFFSET_MS, brazilDay } from '../time/brazilTime'
import { THEFT_SCENE } from '../village/theftLetters'
import { GROWN_WILD_FIRST_ID } from '../wilds/wildIds'

const T0 = Date.UTC(2026, 11, 6, 12)
const LATER = T0 + 10 * DAY_MS
const tileset = new GroundTileset(makeTestTilesetData(Object.values(GROUND_TERRAIN)))

function player(id: string): PlayerDoc {
  const doc = createPlayerDoc({
    id,
    look: defaultStarterLook('mulher'),
    farm: { name: `Sítio ${id}`, biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: T0,
  })
  doc.progress.level = 8
  return doc
}

/** The owner's farm with a ripe crop on (u, 1) for every crop given, watered all the way. */
function marked() {
  const thief = player('ladra')
  thief.steal.visit = { ownerId: 'dona', farm: 'Sítio dona', caught: false, thefts: 0, x: 1, y: 2 }
  return thief
}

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
  it.each(['rabanete', 'alface', 'cenoura'])('takes the same %s harvest and one roll without awarding XP', (id) => {
    let rolls = 0
    const robbed = ripeFarm([id], LATER, () => {
      rolls++
      return 0.04
    })
    const kept = ripeFarm([id], LATER, () => 0.04)
    const thief = marked()
    const before = [{ ...robbed.doc.progress }, { ...thief.progress }]
    const tile = robbed.doc.tiles[tileKey(0, 1)]!
    const soil = { ...tile, crop: null }
    expect(canSpare(tile.crop!)).toBe(true)
    expect(checkTheft(robbed, thief, 0, 1)).toBeNull()
    expect(rolls).toBe(0)
    const unit = rob(robbed) as StolenUnit
    expect(rolls).toBe(1)
    expect(harvestPlot(kept, 0, 1)).toMatchObject(unit)
    expect(unit.qty).toBe(cropById(id)!.units)
    expect(tile).toEqual(soil)
    expect(rob(robbed)).toBe(THEFT_REFUSAL.notRipe)
    expect(harvestPlot(robbed, 0, 1)).toBe(FARM_REFUSAL.nothingToHarvest)
    expect(rolls).toBe(1)
    receiveStolen(thief, unit, LATER, 0, 1, false)
    expect([robbed.doc.progress, thief.progress]).toEqual(before)
    expect(robbed.doc.steal.lostToday.count).toBe(1)
    expect(thief.steal.takenToday.count).toBe(1)
    expect(countOf(thief.inventory, id, unit.quality)).toBe(0)
    const resumed = JSON.parse(JSON.stringify(thief))
    expect(pendingLoot(resumed)).toEqual([unit])
    finishTheftVisit(resumed, LATER)
    finishTheftVisit(resumed, LATER)
    expect(countOf(resumed.inventory, id, unit.quality)).toBe(unit.qty)
  })

  it('leaves the remainder of a partially robbed legacy crop for its owner', () => {
    const ctx = ripeFarm(['rabanete'])
    const crop = ctx.doc.tiles[tileKey(0, 1)]!.crop!
    crop.stolen = 1
    expect(canSpare(crop)).toBe(false)
    expect(rob(ctx)).toBe(THEFT_REFUSAL.nothingToSpare)
    expect(harvestPlot(ctx, 0, 1)).toMatchObject({ qty: 2 })
  })

  it('requires room for the whole harvest at every quality before rolling', () => {
    const ctx = ripeFarm(['rabanete'])
    const thief = marked()
    fillBag(thief)
    for (let quality = 0; quality < 4; quality++) {
      thief.inventory[quality] = { itemId: 'rabanete', quality, qty: INVENTORY.stackMax - 3 }
    }
    expect(checkTheft(ctx, thief, 0, 1)).toBeNull()
    thief.inventory[2]!.qty++
    expect(checkTheft(ctx, thief, 0, 1)).toBe(THEFT_REFUSAL.bagFull)
    expect(ctx.doc.tiles[tileKey(0, 1)]!.crop).not.toBeNull()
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

  it('checks both levels with owner priority regardless of account age', () => {
    const ctx = ripeFarm(['rabanete'])
    const visitor = player('ladra')
    ctx.doc.progress.level = 7
    visitor.progress.level = 7
    expect(checkTheft(ctx, visitor, 0, 1)).toBe(THEFT_REFUSAL.ownerLevel)
    expect(rob(ctx)).toBe(THEFT_REFUSAL.ownerLevel)
    ctx.doc.progress.level = 8
    expect(checkTheft(ctx, visitor, 0, 1)).toBe(THEFT_REFUSAL.visitorLevel)
    visitor.progress.level = 8
    const today = ripeFarm(['rabanete'], T0 + DAY_MS)
    Object.assign(today.doc.steal, { protectedUntil: LATER })
    expect(checkTheft(today, visitor, 0, 1)).toBeNull()
  })

  it('lets a farm be robbed of a quarter of its sources a day, and a thief take nine, three per farm (#651)', () => {
    const ctx = ripeFarm(['rabanete', 'rabanete', 'rabanete', 'rabanete', 'rabanete'])
    expect(victimDayLimit(ctx.doc)).toBe(4)
    for (let u = 0; u < 4; u++) expect(rob(ctx, u)).toMatchObject({ itemId: 'rabanete' })
    expect(checkTheft(ctx, player('ladra'), 4, 1)).toBe(THEFT_REFUSAL.victimLimit)
    // A bigger garden raises the ceiling at once, without forgetting what was already taken.
    ctx.doc.garden = { cols: 5, rows: 4 }
    expect(victimDayLimit(ctx.doc)).toBe(5)
    expect(checkTheft(ctx, player('ladra'), 4, 1)).toBeNull()
    ctx.doc.garden = undefined as never
    expect(checkTheft(ctx, player('ladra'), 4, 1)).toBe(THEFT_REFUSAL.victimLimit)
    expect(checkTheft({ ...ctx, now: LATER + DAY_MS }, player('ladra'), 4, 1)).toBeNull()

    const unit = { itemId: 'rabanete', qty: 1, quality: 0 }
    const thief = marked()
    const stealOn = (ownerId: string, times: number) => {
      thief.steal.visit = { ownerId, farm: ownerId, caught: false, thefts: 0, x: 1, y: 2 }
      for (let n = 0; n < times; n++) receiveStolen(thief, unit, LATER, n, 1, false)
    }
    const farm = (id: string) => {
      const other = ripeFarm(['rabanete'])
      other.doc.id = id
      return other
    }
    stealOn('a', THEFT.perThiefFarmDay)
    expect(checkTheft(farm('a'), thief, 0, 1)).toBe(THEFT_REFUSAL.farmLimit)
    expect(checkTheft(farm('b'), thief, 0, 1)).toBeNull()
    stealOn('b', 3)
    stealOn('c', 3)
    expect(checkTheft(farm('d'), thief, 0, 1)).toBe(THEFT_REFUSAL.thiefLimit)
    expect(theftOutlook(farm('d').doc, thief, LATER)).toEqual({ left: 0, block: THEFT_REFUSAL.thiefLimit })
    expect(checkTheft({ ...farm('a'), now: LATER + DAY_MS }, thief, 0, 1)).toBeNull()
    expect(theftOutlook(farm('a').doc, thief, LATER + DAY_MS)).toEqual({ left: 3, block: null })
  })

  it('says how much a thief may still take on a farm by its tightest limit, and why it is nothing', () => {
    const thief = marked()
    const farm: RobbedFarm = { ownerId: 'dona', isOwnerNew: false, suffered: 2, ceiling: 6 }
    const outlook = (seen: Partial<RobbedFarm> = {}) => theftOutlookOn({ ...farm, ...seen }, thief, LATER)
    expect(outlook()).toEqual({ left: THEFT.perThiefFarmDay, block: null })
    expect(outlook({ suffered: 5 })).toEqual({ left: 1, block: null })
    expect(outlook({ suffered: 6 })).toEqual({ left: 0, block: THEFT_REFUSAL.victimLimit })
    expect(outlook({ isOwnerNew: true }).block).toBe(THEFT_REFUSAL.ownerLevel)
    blockThefts(thief, 'dona', LATER)
    expect(outlook().block).toBe(THEFT_REFUSAL.caught)
    expect(outlook({ ownerId: 'outra' }).block).toBeNull()
    thief.progress.level = THEFT.minLevel - 1
    expect(outlook().block).toBe(THEFT_REFUSAL.visitorLevel)
  })

  it('counts every garden and estufa cell, hen and milk animal once, ripe or not (#651)', () => {
    const doc = player('dona')
    expect(theftCapacity(doc)).toBe(16)
    doc.garden = { cols: 6, rows: 6 }
    doc.coop = { ...doc.coop, size: 4, hens: [newHen(1), newHen(2)] }
    doc.barn = { ...doc.barn, size: 4, animals: [newBarnAnimal(1, 'vaca', 0), newBarnAnimal(2, 'cabra', 1)] }
    doc.repairs.estufa = 1
    expect(theftCapacity(doc)).toBe(36 + 4 + 9)
  })

  it('counts every planted fruit tree once, with fruit or not, and no other tree', () => {
    const doc = player('dona')
    const planted = (id: number, stage: string) =>
      (doc.wilds[GROWN_WILD_FIRST_ID + id] = { stage, hits: 0, regrowAt: LATER, at: { u: id + 0.5, v: 5.5 } })
    planted(0, 'laranjeira')
    planted(1, 'parreira_muda')
    planted(2, 'arvore_nova')
    expect(theftCapacity(doc)).toBe(16 + 2)
  })

  it('notes thefts for Danilo only while the owner is away, one line per thief and crop', () => {
    const ctx = ripeFarm(['rabanete', 'rabanete', 'rabanete'])
    rob(ctx, 0, false)
    expect(ctx.doc.steal.robbed).toEqual([])
    rob(ctx, 1, true)
    rob(ctx, 2, true)
    expect(ctx.doc.steal.robbed).toEqual([{ name: 'Rosa', itemId: 'rabanete', qty: 6 }])
    readTheftNote(ctx.doc)
    expect(ctx.doc.steal.robbed).toEqual([])
  })

  it('keeps for Danilo what he saw: the night, the sky and the dog, added up as more goes', () => {
    const ctx = ripeFarm(['rabanete', 'rabanete'])
    const night = (brazilDay(LATER) + 1) * DAY_MS - BRAZIL_UTC_OFFSET_MS
    rob({ ...ctx, now: night }, 0, true)
    ctx.doc.repairs.casinha = 1
    robPlot({ ...ctx, now: night + DAY_MS / 2 }, 1, 1, 'Rosa', true, [THEFT_SCENE.rain])
    expect(ctx.doc.steal.robbed).toEqual([
      { name: 'Rosa', itemId: 'rabanete', qty: 6, scenes: [THEFT_SCENE.night, THEFT_SCENE.rain, THEFT_SCENE.dog] },
    ])
  })
})

it('removes the only loss after a recovery even alongside a legacy attempt', () => {
  const ctx = ripeFarm(['rabanete'])
  const thief = marked()
  const legacy = { attempt: true as const, name: 'Lia', qty: 2 }
  ctx.doc.steal.robbed.push(legacy)
  const unit = robPlot(ctx, 0, 1, 'Lia', true) as StolenUnit
  receiveStolen(thief, unit, LATER, 0, 1, true)
  expect(ctx.doc.steal.robbed).toEqual([legacy, { itemId: 'rabanete', name: 'Lia', qty: 3 }])
  expect(recoverStolen(ctx.doc, thief, 'Lia', LATER)?.recovered).toBe('bag')
  expect(ctx.doc.steal.robbed).toEqual([legacy])
})

it('keeps only the last harvest at risk, and recovers it only once', () => {
  const ctx = ripeFarm(['rabanete', 'rabanete'])
  const thief = marked()
  const first = rob(ctx, 0, true) as StolenUnit
  receiveStolen(thief, first, LATER, 0, 1, true)
  const last = rob(ctx, 1, true) as StolenUnit
  receiveStolen(thief, last, LATER, 1, 1, true)
  expect(countOf(thief.inventory, first.itemId, first.quality)).toBe(0)
  expect(pendingLoot(thief).reduce((n, stack) => n + stack.qty, 0)).toBe(6)
  expect(harvestPlot(ctx, 1, 1)).toBe(FARM_REFUSAL.nothingToHarvest)
  const before = countOf(ctx.doc.inventory, last.itemId, last.quality)
  expect(recoverStolen(ctx.doc, thief, 'Rosa', LATER)?.recovered).toBe('bag')
  expect(recoverStolen(ctx.doc, thief, 'Rosa', LATER)).toBeUndefined()
  expect(countOf(ctx.doc.inventory, last.itemId, last.quality)).toBe(before + 3)
  expect(ctx.doc.steal.robbed).toEqual([{ name: 'Rosa', itemId: 'rabanete', qty: 3 }])
  expect(pendingLoot(thief)).toEqual([first])
  expect(countOf(thief.inventory, first.itemId, first.quality)).toBe(0)
  finishTheftVisit(thief, LATER)
  expect(countOf(thief.inventory, first.itemId, first.quality)).toBe(3)
})

it('keeps the unit reserved if the owner is full, then retries on a matching stack without mail', () => {
  const owner = player('dona'),
    thief = marked()
  const unit = { itemId: 'rabanete', qty: 3, quality: 3 }
  receiveStolen(thief, unit, LATER, 0, 1, false)
  fillBag(owner)
  expect(recoverStolen(owner, thief, 'Rosa', LATER)?.recovered).toBe('full')
  expect(wasCaught(thief, owner.id, LATER)).toBe(true)
  expect(owner.mailbox).toEqual([])
  expect(thief.steal.visit?.last).toMatchObject(unit)
  owner.inventory[0] = { ...unit, qty: INVENTORY.stackMax - 2 }
  expect(recoverStolen(owner, thief, 'Rosa', LATER)?.recovered).toBe('full')
  expect(thief.steal.visit?.last).toMatchObject(unit)
  owner.inventory[0]!.qty--
  expect(recoverStolen(owner, thief, 'Rosa', LATER)?.recovered).toBe('bag')
  expect(owner.inventory[0]!.qty).toBe(INVENTORY.stackMax)
})

it('reserves space for the held item on another attempt', () => {
  const ctx = ripeFarm(['rabanete']),
    thief = marked()
  fillBag(thief)
  thief.inventory.pop()
  receiveStolen(thief, { itemId: 'cenoura', quality: 0, qty: 1 }, LATER, 1, 1, false)
  expect(checkTheft(ctx, thief, 0, 1)).toBe(THEFT_REFUSAL.bagFull)
  finishTheftVisit(thief, LATER)
  expect(countOf(thief.inventory, 'cenoura')).toBe(1)
})

it('survives a new visit and reload until Brazil midnight, scoped by farm and ahead of the cap', () => {
  const ctx = ripeFarm(['rabanete']),
    thief = marked()
  const midnight = Date.UTC(2026, 11, 17, 3)
  blockThefts(thief, ctx.doc.id, midnight - 1)
  finishTheftVisit(thief, LATER)
  const back = JSON.parse(JSON.stringify(thief))
  expect(theftWait(midnight - 1)).toBe(1)
  expect(wasCaught(back, 'outra', midnight - 1)).toBe(false)
  expect(wasCaught(back, ctx.doc.id, midnight)).toBe(false)
  back.steal.takenToday = { day: Math.floor((midnight - 1 - 3 * 3600000) / DAY_MS), count: THEFT.perThiefDay }
  expect(checkTheft({ ...ctx, now: midnight - 1 }, back, 0, 1)).toBe(THEFT_REFUSAL.caught)
  expect(checkTheft({ ...ctx, now: midnight }, back, 0, 1)).toBeNull()
})

it('keeps ten ordinary units usable and all loot masked through reconnect until the gate', () => {
  const thief = marked()
  const unit = { itemId: 'rabanete', quality: 2, qty: 1 }
  thief.inventory = [{ ...unit, qty: 10 }]
  receiveStolen(thief, unit, LATER, 1, 1, false)
  receiveStolen(thief, unit, LATER, 2, 1, false)
  const resumed = JSON.parse(JSON.stringify(thief)) as PlayerDoc
  expect(removeItem(resumed.inventory, unit.itemId, 11, 2)).toBe(false)
  expect(removeItem(resumed.inventory, unit.itemId, 10, 2)).toBe(true)
  expect(pendingLoot(resumed)).toEqual([{ ...unit, qty: 2 }])
  resumed.steal.visit!.caught = true
  finishTheftVisit(resumed, LATER)
  finishTheftVisit(resumed, LATER)
  expect(resumed.inventory).toEqual([{ ...unit, qty: 2 }])
  expect(pendingLoot(resumed)).toEqual([])
})
it('reserves previous loot after recovery, respecting partial stacks in a full bag', () => {
  const thief = marked()
  const unit = { itemId: 'rabanete', quality: 1, qty: 1 }
  fillBag(thief)
  thief.inventory[0] = { ...unit, qty: INVENTORY.stackMax - 2 }
  expect(fitsInBag(thief, [unit])).toBe(true)
  receiveStolen(thief, unit, LATER, 1, 1, false)
  receiveStolen(thief, unit, LATER, 2, 1, false)
  expect(fitsInBag(thief, [unit])).toBe(false)
  expect(hasFreeBagSlot(thief)).toBe(false)
  expect(recoverStolen(player('dona'), thief, 'Rosa', LATER)?.recovered).toBe('bag')
  expect(fitsInBag(thief, [unit])).toBe(true)
  expect(fitsInBag(thief, [{ ...unit, qty: 2 }])).toBe(false)
  finishTheftVisit(thief, LATER)
  expect(thief.inventory[0]!.qty).toBe(INVENTORY.stackMax - 1)
})

describe('egg theft (#233)', () => {
  function withEggs() {
    const ctx = ripeFarm(['rabanete', 'rabanete'])
    ctx.doc.coop.size = 4
    ctx.doc.coop.hens = Array.from({ length: 4 }, (_, i) => ({
      ...newHen(i + 10),
      nest: i === 0 ? (0 as const) : (2 as const),
      streak: 6,
    }))
    return ctx
  }
  it('replays one exact owner pickup with no RNG or XP and only empties the selected nest', () => {
    const ctx = withEggs(),
      replay = withEggs(),
      normal = withEggs(),
      thief = marked()
    const before = { ...ctx.doc.progress }
    expect(takeEgg(normal.doc, 11)).toBeNull()
    const command = { type: 'robbed', u: 0.5, v: 2.5, hen: 11, thief: 'Rosa', away: true } as const
    const { outcome, applied } = executeFarmCommand(ctx, command, LATER)
    expect(applied.rolls).toEqual([])
    expect(outcome.stolen).toEqual(normal.doc.inventory.find((item) => item.itemId === 'ovo'))
    expect(outcome.stolen).toEqual({ itemId: 'ovo', qty: 1, quality: 2 })
    expect(ctx.doc.coop).toEqual(normal.doc.coop)
    expect(ctx.doc.progress).toEqual(before)
    expect(replayFarmCommand(replay, applied).stolen).toEqual(outcome.stolen)
    expect(replayFarmCommand(replay, applied).refusal).toBe(THEFT_REFUSAL.emptyNest)
    expect(replay.doc.coop).toEqual(ctx.doc.coop)
    expect(replay.doc.steal.lostToday.count).toBe(1)
    const xp = thief.progress.xp
    receiveStolen(thief, outcome.stolen!, LATER, 0.5, 2.5, true)
    expect(pendingLoot(thief)).toEqual([outcome.stolen])
    expect(countOf(thief.inventory, 'ovo', 2)).toBe(0)
    finishTheftVisit(thief, LATER)
    finishTheftVisit(thief, LATER)
    expect(countOf(thief.inventory, 'ovo', 2)).toBe(1)
    expect(thief.progress.xp).toBe(xp)
  })

  it('shares the caps with crops and eggs, reports only unrecovered quantities', () => {
    const ctx = withEggs(),
      thief = marked()
    // Nine cells and three hens: the farm gives up three a day.
    ctx.doc.garden = { cols: 3, rows: 3 }
    thief.steal.takenToday = { day: brazilDay(LATER), count: THEFT.perThiefDay - 5 }
    const egg = (id: number) => robNest(ctx, id, 'Rosa', true) as StolenUnit
    const unit = rob(ctx, 0, true) as StolenUnit
    receiveStolen(thief, unit, LATER, 0, 1, true)
    for (const n of [10, 11]) receiveStolen(thief, egg(n), LATER, 0.5, n - 8.5, true)
    expect(ctx.doc.steal.robbed).toEqual([
      { name: 'Rosa', itemId: 'rabanete', qty: 3 },
      { name: 'Rosa', itemId: 'ovo', qty: 2 },
    ])
    expect(checkTheft(ctx, player('outra-ladra'), 0, 0, { hen: 12 })).toBe(THEFT_REFUSAL.victimLimit)
    expect(checkTheft(ctx, player('outra-ladra'), 1, 1)).toBe(THEFT_REFUSAL.victimLimit)
    expect(egg(12)).toBe(THEFT_REFUSAL.victimLimit)
    const other = withEggs()
    other.doc.id = 'outra'
    finishTheftVisit(thief, LATER)
    thief.steal.visit = { ownerId: 'outra', farm: 'outra', x: 0, y: 0, caught: false, thefts: 0 }
    receiveStolen(thief, rob(other, 0, true) as StolenUnit, LATER, 0, 1, true)
    const last = robNest(other, 11, 'Rosa', true) as StolenUnit
    receiveStolen(thief, last, LATER, 0.5, 2.5, true)
    expect(checkTheft(other, thief, 0, 0, { hen: 12 })).toBe(THEFT_REFUSAL.thiefLimit)
    expect(checkTheft(other, thief, 1, 1)).toBe(THEFT_REFUSAL.thiefLimit)
    fillBag(other.doc)
    expect(recoverStolen(other.doc, thief, 'Rosa', LATER)?.recovered).toBe('full')
    expect(thief.steal.visit?.last).toMatchObject(last)
    other.doc.inventory.pop()
    expect(recoverStolen(other.doc, thief, 'Rosa', LATER)?.recovered).toBe('bag')
    expect(recoverStolen(other.doc, thief, 'Rosa', LATER)).toBeUndefined()
    expect(other.doc.steal.robbed).toEqual([{ name: 'Rosa', itemId: 'rabanete', qty: 3 }])
    expect(other.doc.coop.hens[1]?.nest).toBeNull()
    expect(countOf(other.doc.inventory, 'ovo', 2)).toBe(1)
  })
  it('leaves the thief empty-handed when the owner takes the egg during the bar', () => {
    const ctx = withEggs()
    const thief = marked()
    expect(checkTheft(ctx, thief, 0.5, 1.5, { hen: 10 })).toBeNull()
    expect(takeEgg(ctx.doc, 10)).toBeNull()
    expect(checkTheft(ctx, thief, 0.5, 1.5, { hen: 10 })).toBe(THEFT_REFUSAL.emptyNest)
    expect(robNest(ctx, 10, 'Rosa', true)).toBe(THEFT_REFUSAL.emptyNest)
    expect(ctx.doc.steal.lostToday.count).toBe(0)
    expect(ctx.doc.steal.robbed).toEqual([])
    expect(countOf(ctx.doc.inventory, 'ovo', 0)).toBe(1)
  })

  it('requires both levels and reserves only the already rolled quality', () => {
    const ctx = withEggs(),
      thief = marked()
    const check = () => checkTheft(ctx, thief, 0.5, 1.5, { hen: 10 })
    ctx.doc.progress.level = 7
    expect(check()).toBe(THEFT_REFUSAL.ownerLevel)
    ctx.doc.progress.level = 8
    thief.progress.level = 7
    expect(check()).toBe(THEFT_REFUSAL.visitorLevel)
    thief.progress.level = 8
    fillBag(thief)
    expect(check()).toBe(THEFT_REFUSAL.bagFull)
    expect(ctx.doc.coop.hens[0]?.nest).toBe(0)
    thief.inventory[0] = { itemId: 'ovo', qty: 1, quality: 0 }
    expect(check()).toBeNull()
    expect(checkTheft(ctx, thief, 0.5, 2.5, { hen: 11 })).toBe(THEFT_REFUSAL.bagFull)
  })
})

describe('milk theft (#248)', () => {
  function withMilk() {
    const ctx = ripeFarm(['rabanete'])
    ctx.doc.barn = {
      size: 4,
      animals: [
        { ...newBarnAnimal(45, 'vaca', 2), milk: 2, streak: 6 },
        { ...newBarnAnimal(37, 'cabra', 0), milk: 0, streak: 3 },
      ],
    }
    ctx.doc.coop.size = 4
    ctx.doc.coop.hens = [{ ...newHen(1), nest: 1 }]
    return ctx
  }
  it.each([
    [45, 'leite-vaca', 2],
    [37, 'leite-cabra', 0],
  ] as const)('replays a single owner-equivalent milking of %i without XP or RNG', (animal, itemId, quality) => {
    const ctx = withMilk(),
      normal = withMilk(),
      replay = withMilk(),
      thief = marked()
    const before = { ...ctx.doc.progress },
      xp = thief.progress.xp
    expect(milkAnimal(normal.doc, animal)).toBeNull()
    const { outcome, applied } = executeFarmCommand(
      ctx,
      { type: 'robbed', animal, thief: 'Rosa', away: true, u: 1, v: 2 },
      LATER,
    )
    expect(outcome.stolen).toEqual({ itemId, qty: 1, quality })
    expect(outcome.stolen).toEqual(normal.doc.inventory.find((s) => s.itemId === itemId))
    expect(ctx.doc.barn).toEqual(normal.doc.barn)
    expect(ctx.doc.progress).toEqual(before)
    expect(applied.rolls).toEqual([])
    expect(replayFarmCommand(replay, applied).stolen).toEqual(outcome.stolen)
    expect(replayFarmCommand(replay, applied).refusal).toBe(THEFT_REFUSAL.noMilk)
    expect(replay.doc.barn).toEqual(ctx.doc.barn)
    expect(replay.doc.steal.robbed).toEqual([{ itemId, qty: 1, name: 'Rosa' }])
    receiveStolen(thief, outcome.stolen!, LATER, 1, 2, true)
    expect(pendingLoot(thief)).toEqual([outcome.stolen])
    expect(countOf(thief.inventory, itemId)).toBe(0)
    finishTheftVisit(thief, LATER)
    finishTheftVisit(thief, LATER)
    expect(countOf(thief.inventory, itemId, quality)).toBe(1)
    expect(thief.progress.xp).toBe(xp)
  })
  it('checks the exact tier and kind before taking, then rechecks readiness after owner pickup', () => {
    const ctx = withMilk(),
      thief = marked()
    const check = () => checkTheft(ctx, thief, 1, 2, { animal: 45 })
    thief.progress.level = 7
    expect(check()).toBe(THEFT_REFUSAL.visitorLevel)
    thief.progress.level = 8
    ctx.doc.progress.level = 7
    expect(check()).toBe(THEFT_REFUSAL.ownerLevel)
    ctx.doc.progress.level = 8
    fillBag(thief)
    thief.inventory[0] = { itemId: 'leite-vaca', quality: 1, qty: 1 }
    expect(check()).toBe(THEFT_REFUSAL.bagFull)
    expect(ctx.doc.barn.animals[0]?.milk).toBe(2)
    thief.inventory[0]!.quality = 2
    expect(check()).toBeNull()
    expect(checkTheft(ctx, thief, 1, 2, { animal: 37 })).toBe(THEFT_REFUSAL.bagFull)
    expect(milkAnimal(ctx.doc, 45)).toBeNull()
    expect(check()).toBe(THEFT_REFUSAL.noMilk)
    expect(robMilk(ctx, 45, 'Rosa', true)).toBe(THEFT_REFUSAL.noMilk)
    expect(ctx.doc.steal.lostToday.count).toBe(0)
  })
  it('shares both caps with eggs and crops, keeping only unrecovered quantities for Danilo', () => {
    const ctx = withMilk(),
      thief = marked()
    ctx.doc.garden = { cols: 3, rows: 3 }
    thief.steal.takenToday = { day: brazilDay(LATER), count: THEFT.perThiefDay - 5 }
    const take = (unit: StolenUnit | string) => receiveStolen(thief, unit as StolenUnit, LATER, 1, 2, true)
    take(rob(ctx, 0, true))
    take(robNest(ctx, 1, 'Rosa', true))
    take(robMilk(ctx, 45, 'Rosa', true))
    expect(checkTheft(ctx, player('outra-ladra'), 1, 2, { animal: 37 })).toBe(THEFT_REFUSAL.victimLimit)
    expect(robMilk(ctx, 37, 'Rosa', true)).toBe(THEFT_REFUSAL.victimLimit)
    expect(ctx.doc.steal.robbed).toEqual([
      { name: 'Rosa', itemId: 'rabanete', qty: 3 },
      { name: 'Rosa', itemId: 'ovo', qty: 1 },
      { name: 'Rosa', itemId: 'leite-vaca', qty: 1 },
    ])
    finishTheftVisit(thief, LATER)
    const other = withMilk()
    other.doc.id = 'outra'
    thief.steal.visit = { ownerId: 'outra', farm: 'outra', caught: false, thefts: 0, x: 1, y: 2 }
    take(robNest(other, 1, 'Rosa', true))
    take(robMilk(other, 37, 'Rosa', true))
    expect(checkTheft(other, thief, 1, 2, { animal: 45 })).toBe(THEFT_REFUSAL.thiefLimit)
    fillBag(other.doc)
    expect(recoverStolen(other.doc, thief, 'Rosa', LATER)?.recovered).toBe('full')
    expect(thief.steal.visit?.last?.itemId).toBe('leite-cabra')
    other.doc.inventory.pop()
    expect(recoverStolen(other.doc, thief, 'Rosa', LATER)?.recovered).toBe('bag')
    expect(countOf(other.doc.inventory, 'leite-cabra', 0)).toBe(1)
    expect(other.doc.steal.robbed).toEqual([{ name: 'Rosa', itemId: 'ovo', qty: 1 }])
    expect(other.doc.barn.animals[1]?.milk).toBeNull()
  })
})

describe("a friend's fruit tree", () => {
  const orange = treeForFrame('laranjeira')!
  const TREE = GROWN_WILD_FIRST_ID
  const orchard = (regrowAt = LATER) => {
    const ctx = ripeFarm([], LATER, () => 0)
    ctx.doc.progress.level = orange.level
    ctx.doc.wilds[TREE] = { stage: 'laranjeira_adulta', hits: 0, regrowAt, at: { u: 5.5, v: 5.5 } }
    return ctx
  }
  const check = (ctx: FarmContext, thief = marked()) => checkTheft(ctx, thief, 5, 5, { tree: TREE })

  it('gives all its ripe fruit as one theft and stays, growing the next ones', () => {
    const ctx = orchard()
    expect(check(ctx)).toBeNull()
    expect(robTree(ctx, TREE, 'Rosa', true)).toMatchObject({ itemId: orange.fruit, qty: orange.units })
    expect(ctx.doc.steal.lostToday.count).toBe(1)
    expect(ctx.doc.steal.robbed).toMatchObject([{ name: 'Rosa', itemId: orange.fruit, qty: orange.units }])
    expect(ctx.doc.wilds[TREE]!.stage).toBe('laranjeira_adulta')
    expect(ctx.doc.wilds[TREE]!.regrowAt).toBeGreaterThanOrEqual(LATER + orange.interval * DAY_MS)
    expect(countOf(ctx.doc.inventory, orange.fruit)).toBe(0)
    expect(check(ctx)).toBe(THEFT_REFUSAL.notRipe)
    expect(robTree(ctx, TREE, 'Rosa', true)).toBe(THEFT_REFUSAL.notRipe)
  })

  it('keeps its green fruit, and its ripe fruit from a full Bolsa', () => {
    expect(check(orchard(LATER + 1))).toBe(THEFT_REFUSAL.notRipe)
    const full = marked()
    fillBag(full)
    expect(check(orchard(), full)).toBe(THEFT_REFUSAL.bagFull)
  })
})
