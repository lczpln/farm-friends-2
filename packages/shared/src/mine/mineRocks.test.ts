import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { HOUR_MS } from '../constants/time'
import { energyAt } from '../energy/energy'
import { countOf } from '../inventory/inventory'
import { fillBag } from '../inventory/testBag'
import { isSellableItem, itemInfo } from '../items/catalogue'
import { MATERIAL_ID } from '../items/materials'
import { createPlayerDoc } from '../player/createPlayerDoc'
import type { PlayerDoc } from '../player/PlayerDoc'
import {
  MINE_ENERGY_PER_HIT,
  MINE_OPEN_LEVEL,
  MINE_ORE,
  MINE_ROCK_SIZE,
  hitsToBreak,
  yieldOfRock,
  type MineOre,
  type MineRockSize,
} from './constants'
import {
  MINE_REACH_TILES,
  MINE_REFUSAL,
  hitMineRock,
  isMineRockBroken,
  mineHitsLeft,
  mineDay,
  mineRockKey,
  type MineHitResult,
  type MineRock,
} from './mineRocks'
import { ORE_ITEM_ID, itemOfOre } from './ores'

const T0 = Date.UTC(2026, 11, 16, 12)
const HERE = { x: 5, y: 5 }
const FLOOR = 1
const LEAST = () => 0.99
const MOST = () => 0

function miner(level = MINE_OPEN_LEVEL, pickaxeTier = 0): PlayerDoc {
  const doc = createPlayerDoc({
    id: 'miner',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'mina', x: 5, y: 5 },
    now: T0,
  })
  doc.progress.level = level
  doc.tools.tiers.picareta = pickaxeTier
  doc.energy.current = doc.energy.max
  doc.energy.updatedAt = T0
  return doc
}

const rockOf = (ore: MineOre, x = 5, y = 6, size: MineRockSize = MINE_ROCK_SIZE.small): MineRock => ({
  id: 1,
  ore,
  size,
  x,
  y,
})
const bigRockOf = (ore: MineOre): MineRock => rockOf(ore, 5, 6, MINE_ROCK_SIZE.big)

/** Hits a rock until it breaks; returns the last result. */
function breakRock(doc: PlayerDoc, rock: MineRock, random = LEAST): MineHitResult {
  let result: MineHitResult | undefined
  while (mineHitsLeft(doc, FLOOR, rock, T0) > 0) {
    const outcome = hitMineRock(doc, FLOOR, rock, HERE, T0, random)
    if (typeof outcome === 'string') throw new Error(`refused: ${outcome}`)
    result = outcome
  }
  return result!
}

describe('hitting a mine rock', () => {
  it('does not hit a rock whose most ore the Bolsa could not take (#410)', () => {
    const doc = miner()
    fillBag(doc)
    const energy = doc.energy.current
    expect(hitMineRock(doc, FLOOR, rockOf(MINE_ORE.stone), HERE, T0, LEAST)).toBe(MINE_REFUSAL.bagFull)
    expect(doc.energy.current).toBe(energy)
    expect(doc.mine.hits).toEqual({})
  })

  it('breaks a rock in the blows its ore, size and pickaxe ask for, spending 2 energy each', () => {
    for (const ore of Object.values(MINE_ORE)) {
      for (const rock of [rockOf(ore), bigRockOf(ore)]) {
        const doc = miner(15, 2)
        const before = energyAt(doc.energy, T0)
        expect(breakRock(doc, rock).broken).toBe(true)
        expect(before - energyAt(doc.energy, T0)).toBe(hitsToBreak(rock, 2) * MINE_ENERGY_PER_HIT)
      }
    }
  })

  it('gives the ore of a cracked rock on the next blow when a better pickaxe was forged meanwhile', () => {
    const doc = miner(22, 1)
    const rock = rockOf(MINE_ORE.silver)
    for (let blow = 0; blow < 3; blow++) hitMineRock(doc, FLOOR, rock, HERE, T0, LEAST)
    doc.tools.tiers.picareta = 2
    expect(isMineRockBroken(doc, FLOOR, rock, T0)).toBe(false)
    expect(hitMineRock(doc, FLOOR, rock, HERE, T0, LEAST)).toMatchObject({ broken: true })
    expect(countOf(doc.inventory, ORE_ITEM_ID.silver)).toBe(1)
    expect(hitMineRock(doc, FLOOR, rock, HERE, T0, LEAST)).toBe(MINE_REFUSAL.broken)
  })

  it('says how many blows are left and gives nothing until the last one', () => {
    const doc = miner()
    const first = hitMineRock(doc, FLOOR, rockOf(MINE_ORE.stone), HERE, T0, LEAST) as MineHitResult
    expect(first).toMatchObject({ broken: false, hitsLeft: 1, drops: [] })
    expect(countOf(doc.inventory, MATERIAL_ID.pedra)).toBe(0)
  })

  it('puts the ore in the bag within its yield range, a higher roll giving less', () => {
    for (const ore of Object.values(MINE_ORE)) {
      for (const rock of [rockOf(ore), bigRockOf(ore)]) {
        const { min, max } = yieldOfRock(rock)
        const most = miner(15, 2)
        breakRock(most, rock, MOST)
        const least = miner(15, 2)
        breakRock(least, rock, LEAST)
        expect(countOf(most.inventory, itemOfOre(ore))).toBe(max)
        expect(countOf(least.inventory, itemOfOre(ore))).toBe(min)
      }
    }
    expect(itemOfOre(MINE_ORE.stone)).toBe(MATERIAL_ID.pedra)
    expect(itemOfOre(MINE_ORE.copper)).toBe(ORE_ITEM_ID.copper)
  })

  it('keeps copper and silver ore out of the shipping box in the beta (they are only smelted)', () => {
    for (const id of [ORE_ITEM_ID.copper, ORE_ITEM_ID.silver]) {
      expect(itemInfo(id)).toBeDefined()
      expect(isSellableItem(id)).toBe(false)
    }
  })

  it('gives side-work XP for each blow', () => {
    const doc = miner()
    const before = doc.progress.xp
    hitMineRock(doc, FLOOR, rockOf(MINE_ORE.stone), HERE, T0, LEAST)
    expect(doc.progress.xp).toBeGreaterThan(before)
  })

  it('refuses without changing the doc: locked Nível, too far, a pickaxe too weak, no energy', () => {
    const cases: [PlayerDoc, MineRock, string][] = [
      [miner(MINE_OPEN_LEVEL - 1), rockOf(MINE_ORE.stone), MINE_REFUSAL.locked],
      [miner(), rockOf(MINE_ORE.stone, 5 + MINE_REACH_TILES + 0.5, 5), MINE_REFUSAL.tooFar],
      [miner(15, 0), rockOf(MINE_ORE.silver), MINE_REFUSAL.toolTooWeak],
      [miner(15, 1), rockOf(MINE_ORE.gold), MINE_REFUSAL.toolTooWeak],
    ]
    const tired = miner()
    tired.energy.current = MINE_ENERGY_PER_HIT - 1
    cases.push([tired, rockOf(MINE_ORE.stone), MINE_REFUSAL.noEnergy])
    for (const [doc, rock, refusal] of cases) {
      const before = JSON.stringify(doc)
      expect(hitMineRock(doc, FLOOR, rock, HERE, T0, LEAST)).toBe(refusal)
      expect(JSON.stringify(doc)).toBe(before)
    }
  })

  it('lets the bronze pickaxe break silver and the silver one gold', () => {
    expect(typeof hitMineRock(miner(15, 1), FLOOR, rockOf(MINE_ORE.silver), HERE, T0, LEAST)).toBe('object')
    expect(typeof hitMineRock(miner(15, 2), FLOOR, rockOf(MINE_ORE.gold), HERE, T0, LEAST)).toBe('object')
  })
})

describe("each player's mine day", () => {
  it('lets a player break a rock once a day; the same rock stands whole for another player', () => {
    const lu = miner()
    const bia = miner()
    const rock = rockOf(MINE_ORE.stone)
    breakRock(lu, rock)
    expect(isMineRockBroken(lu, FLOOR, rock, T0)).toBe(true)
    expect(hitMineRock(lu, FLOOR, rock, HERE, T0, LEAST)).toBe(MINE_REFUSAL.broken)
    expect(isMineRockBroken(bia, FLOOR, rock, T0)).toBe(false)
    expect(breakRock(bia, rock).broken).toBe(true)
  })

  it('counts the same rock id on another floor as another rock', () => {
    const doc = miner()
    breakRock(doc, rockOf(MINE_ORE.stone))
    expect(isMineRockBroken(doc, FLOOR + 1, rockOf(MINE_ORE.stone), T0)).toBe(false)
  })

  it('starts a new day at 05:00 Brasília, when the rocks are drawn again', () => {
    const doc = miner()
    const rock = rockOf(MINE_ORE.stone)
    breakRock(doc, rock)
    // T0 is 09:00 in Brasília: 04:59 the next day is still the same mine day, 05:00 is a new one.
    const nextFive = T0 + 20 * HOUR_MS
    expect(mineDay(nextFive - 60_000)).toBe(mineDay(T0))
    expect(isMineRockBroken(doc, FLOOR, rock, nextFive - 60_000)).toBe(true)
    expect(isMineRockBroken(doc, FLOOR, rock, nextFive)).toBe(false)
    const first = hitMineRock(doc, FLOOR, rock, HERE, nextFive, LEAST) as MineHitResult
    expect(first.hitsLeft).toBe(hitsToBreak(rock, 0) - 1)
    expect(doc.mine).toEqual({
      day: mineDay(nextFive),
      floor: 1,
      deepest: 1,
      hits: { [mineRockKey(FLOOR, rock.id)]: 1 },
    })
  })
})
