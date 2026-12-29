import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account/characterLook'
import { HORSE_GOES_HOME_DAYS, HORSE_ID, HORSE_WHISTLE, HORSES, type HorseId } from '../constants/horses'
import { HORSESHOE_SWAP, RARE_ID } from '../constants/rares'
import { DAY_MS } from '../constants/time'
import { WALK_SPEED_TILES_PER_SECOND } from '../constants/movement'
import { INVENTORY } from '../constants/inventory'
import { addItem, countOf } from '../inventory/inventory'
import { MAP_ID } from '../maps/mapIds'
import { REPUTATION_MAX } from '../constants/player'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { cloneDoc, type HorsePlace } from '../player/PlayerDoc'
import { brazilDay } from '../time/brazilTime'
import { checkGift } from '../social/gifts'
import { checkSell } from '../farming/plots'
import { canGoOnStall } from '../stall/stall'
import {
  dismountHorse,
  goesHomeAlone,
  HORSE_REFUSAL,
  horseSheet,
  mountHorse,
  moveSpeedOn,
  riddenHorse,
  stableHorse,
  waitingPlace,
} from './horses'
import { askAtStable, stableRequestOf, type StableRequest } from './stable'
import { blowWhistle, whistleBlock } from './whistle'

const brazilAt = (hour: number) => Date.UTC(2026, 11, 29, hour + 3)
const NOON = brazilAt(12)
const STABLE: HorsePlace = { mapId: 'vila', x: 10.5, y: 20.5, facing: 'down', owner: 'Bento' }
const AT_THE_RIVER: HorsePlace = { mapId: 'rio-estrada', x: 3.5, y: 4.5, facing: 'left', owner: 'Bento' }
const { pony, colt, quarterHorse } = HORSE_ID
const LATER = NOON + 60_000

type Doc = ReturnType<typeof farmer>
const ask = (doc: Doc, request: StableRequest, { now = NOON, atPost = true } = {}) =>
  askAtStable(doc, request, now, atPost, STABLE)
const buyHorse = (doc: Doc, horse: HorseId, when?: Parameters<typeof ask>[2]) =>
  ask(doc, { action: 'buy', horse }, when)
const takeHorse = (doc: Doc, horse: HorseId, when?: Parameters<typeof ask>[2]) =>
  ask(doc, { action: 'take', horse }, when)

function farmer(level: number, reis = 1_000_000) {
  const doc = createPlayerDoc({
    id: 'p',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'vila', x: 1, y: 1 },
    now: NOON,
  })
  doc.progress.level = level
  doc.wallet.reis = reis
  return doc
}

/** Somebody with the pony and the colt, on foot, with the colt waiting before the stable. */
function owner() {
  const doc = farmer(21)
  expect(buyHorse(doc, pony)).toBeNull()
  expect(buyHorse(doc, colt)).toBeNull()
  return doc
}

describe('horses (#888)', () => {
  it('each horse unlocks later, costs more and runs faster than the one before', () => {
    for (const [index, horse] of HORSES.entries()) {
      const before = HORSES[index - 1] ?? { nivel: 1, reis: 0, speed: 1 }
      expect(horse.nivel).toBeGreaterThan(before.nivel)
      expect(horse.reis).toBeGreaterThan(before.reis)
      expect(horse.speed).toBeGreaterThan(before.speed)
    }
  })

  it('rides at the speed of the horse, and walks on none', () => {
    expect(moveSpeedOn(quarterHorse)).toBe(2 * WALK_SPEED_TILES_PER_SECOND)
    expect(moveSpeedOn('')).toBe(WALK_SPEED_TILES_PER_SECOND)
  })

  it('sells a horse once, by its Nível and price, while Guilherme is at his post', () => {
    const { nivel, reis } = horseSheet(pony)
    expect(buyHorse(farmer(nivel - 1), pony)).toBe(HORSE_REFUSAL.locked)
    expect(buyHorse(farmer(nivel, reis - 1), pony)).toBe(HORSE_REFUSAL.notEnoughMoney)
    expect(buyHorse(farmer(nivel), pony, { atPost: false })).toBe(HORSE_REFUSAL.stallClosed)
    expect(buyHorse(farmer(nivel), pony, { now: brazilAt(22) })).toBe(HORSE_REFUSAL.stallClosed)

    const doc = farmer(nivel, reis)
    expect(buyHorse(doc, pony)).toBeNull()
    expect(doc.wallet.reis).toBe(0)
    expect(waitingPlace(doc)).toEqual({ ...STABLE, came: { at: NOON, fromStable: true } })
    expect(buyHorse(doc, pony)).toBe(HORSE_REFUSAL.horseOwned)
  })

  it('takes the Gente Boa discount, as every shop does', () => {
    const { nivel, reis } = horseSheet(pony)
    const doc = farmer(nivel, reis)
    doc.reputation = REPUTATION_MAX
    doc.reputationDay = brazilDay(NOON)
    expect(buyHorse(doc, pony)).toBeNull()
    expect(doc.wallet.reis).toBeGreaterThan(0)
  })

  it('gets on, rides, and leaves the horse where the player got off', () => {
    const doc = owner()
    expect(dismountHorse(doc, AT_THE_RIVER)).toBe(HORSE_REFUSAL.notRiding)
    expect(mountHorse(doc)).toBeNull()
    expect(riddenHorse(doc)).toBe(colt)
    expect(waitingPlace(doc)).toBeUndefined()
    expect(mountHorse(doc)).toBe(HORSE_REFUSAL.alreadyRiding)
    expect(dismountHorse(doc, AT_THE_RIVER)).toBeNull()
    expect(riddenHorse(doc)).toBeUndefined()
    expect(waitingPlace(doc)).toEqual(AT_THE_RIVER)
  })

  it('goes back to the stable by itself once its owner has been away for days, unless they are on it', () => {
    const doc = owner()
    const back = NOON + HORSE_GOES_HOME_DAYS * DAY_MS
    // Nobody has seen them leave yet.
    doc.progress.seenAt = undefined
    expect(goesHomeAlone(doc, back)).toBe(false)
    doc.progress.seenAt = NOON
    expect(goesHomeAlone(doc, back - 1)).toBe(false)
    expect(goesHomeAlone(doc, back)).toBe(true)
    mountHorse(doc)
    expect(goesHomeAlone(doc, back)).toBe(false)
  })

  it('swaps for another one owned, and brings back the one left far away', () => {
    const doc = owner()
    mountHorse(doc)
    dismountHorse(doc, AT_THE_RIVER)
    // The one at the river comes when called, and goes back to the stable when another is taken.
    expect(takeHorse(doc, colt)).toBeNull()
    expect(doc.horses.out).toEqual({ horse: colt, at: { ...STABLE, came: { at: NOON, fromStable: false } } })
    expect(takeHorse(doc, pony)).toBeNull()
    expect(doc.horses).toEqual({
      owned: [pony, colt],
      out: { horse: pony, at: { ...STABLE, came: { at: NOON, fromStable: true } } },
    })
    expect(takeHorse(doc, quarterHorse)).toBe(HORSE_REFUSAL.horseNotOwned)
    expect(takeHorse(doc, colt, { now: brazilAt(22) })).toBe(HORSE_REFUSAL.stallClosed)
  })

  it('leaves the one that is out with Guilherme, ridden or not', () => {
    const doc = owner()
    mountHorse(doc)
    expect(ask(doc, { action: 'leave' })).toBeNull()
    expect(doc.horses).toEqual({ owned: [pony, colt], out: null })
    expect(ask(doc, { action: 'leave' })).toBe(HORSE_REFUSAL.noHorse)
  })

  it('has nothing to get on while every horse is in the stable', () => {
    expect(mountHorse(farmer(30))).toBe(HORSE_REFUSAL.noHorse)
  })
})

describe('the whistle (#888)', () => {
  /** Somebody with a whistle whose colt waits at the river. */
  function whistler() {
    const doc = owner()
    mountHorse(doc)
    dismountHorse(doc, AT_THE_RIVER)
    expect(ask(doc, { action: 'buyWhistle' })).toBeNull()
    return doc
  }
  const BESIDE: HorsePlace = { mapId: MAP_ID.morro, x: 7, y: 8, facing: 'up', owner: 'Bento' }
  const blow = (doc: Doc, area: string, isVisit = false) => blowWhistle(doc, LATER, area, () => BESIDE, isVisit)

  it('is sold once, by its Nível and price, to who has room for it', () => {
    const { itemId, nivel, reis } = HORSE_WHISTLE
    expect(ask(farmer(nivel - 1), { action: 'buyWhistle' })).toBe(HORSE_REFUSAL.locked)
    expect(ask(farmer(nivel, reis - 1), { action: 'buyWhistle' })).toBe(HORSE_REFUSAL.notEnoughMoney)
    const full = farmer(nivel)
    addItem(full.inventory, 'pedra', INVENTORY.bagSlots * INVENTORY.stackMax)
    expect(ask(full, { action: 'buyWhistle' })).toBe(HORSE_REFUSAL.bagFull)

    const doc = farmer(nivel, reis)
    expect(ask(doc, { action: 'buyWhistle' })).toBeNull()
    expect(doc.wallet.reis).toBe(0)
    expect(countOf(doc.inventory, itemId)).toBe(1)
    // Put away in the Baú it is still theirs.
    doc.chest.push(...doc.inventory.splice(0))
    expect(ask(doc, { action: 'buyWhistle' })).toBe(HORSE_REFUSAL.whistleOwned)
  })

  it('stays with its owner as the bamboo rod does: neither sold nor given', () => {
    const doc = whistler()
    const { itemId } = HORSE_WHISTLE
    expect(checkSell(doc, itemId, 1, 0)).not.toBeNull()
    expect(canGoOnStall(doc, itemId)).toBe(false)
    expect(checkGift(doc, { itemId, quality: 0, qty: 1 }, NOON)).not.toBeNull()
  })

  it('brings the horse from another map to beside whoever blows it', () => {
    const doc = whistler()
    expect(blow(doc, MAP_ID.morro)).toBeNull()
    expect(doc.horses.out).toEqual({ horse: colt, at: { ...BESIDE, came: { at: LATER, fromStable: false } } })
  })

  it('brings none where riding does not go either', () => {
    const doc = whistler()
    const before = cloneDoc(doc.horses)
    expect(blow(doc, MAP_ID.mine)).toBe(HORSE_REFUSAL.noHorsesHere)
    expect(blow(doc, MAP_ID.farm, true)).toBe(HORSE_REFUSAL.noHorsesHere)
    expect(doc.horses).toEqual(before)
    expect(blow(doc, MAP_ID.farm)).toBeNull()
  })

  it('has nobody to call while the player rides, or while every horse is in the stable', () => {
    const doc = whistler()
    mountHorse(doc)
    expect(whistleBlock(doc, MAP_ID.farm)).toBe(HORSE_REFUSAL.alreadyRiding)
    stableHorse(doc)
    expect(whistleBlock(doc, MAP_ID.farm)).toBe(HORSE_REFUSAL.horseInStable)
    expect(whistleBlock(farmer(30), MAP_ID.farm)).toBe(HORSE_REFUSAL.noWhistle)
  })
})

describe('the horseshoe he swaps', () => {
  const { itemId, quality, qty } = HORSESHOE_SWAP
  const swap = (doc: Doc) => ask(doc, stableRequestOf({ action: 'swapHorseshoe' })!)

  it('costs the best carrots and no réis, twice at most, wherever the first one is', () => {
    const doc = owner()
    const { reis } = doc.wallet
    addItem(doc.inventory, itemId, qty * 3, quality)
    expect(swap(doc)).toBeNull()
    doc.layout.placed.push({ id: 9000, frame: RARE_ID.horseshoe, map: 'farm', position: { x: 1, y: 1 } })
    doc.inventory = doc.inventory.filter((stack) => stack.itemId !== RARE_ID.horseshoe)
    expect(swap(doc)).toBeNull()
    expect(swap(doc)).toBe(HORSE_REFUSAL.horseshoeMost)
    expect(countOf(doc.inventory, itemId, quality)).toBe(qty)
    expect(countOf(doc.inventory, RARE_ID.horseshoe)).toBe(1)
    expect(doc.wallet.reis).toBe(reis)
  })

  it('takes no other carrots, and nothing from who has no horse of his', () => {
    const doc = owner()
    addItem(doc.inventory, itemId, qty - 1, quality)
    addItem(doc.inventory, itemId, qty, quality - 1)
    expect(swap(doc)).toBe(HORSE_REFUSAL.notEnoughCarrots)
    const walker = farmer(21)
    addItem(walker.inventory, itemId, qty, quality)
    expect(swap(walker)).toBe(HORSE_REFUSAL.needsHorse)
    expect(countOf(walker.inventory, itemId, quality)).toBe(qty)
  })
})
