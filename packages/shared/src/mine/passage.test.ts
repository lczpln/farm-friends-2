import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { HOUR_MS } from '../constants/time'
import { energyAt } from '../energy/energy'
import type { MapZone } from '../maps/GameMap'
import { createPlayerDoc } from '../player/createPlayerDoc'
import type { PlayerDoc } from '../player/PlayerDoc'
import { MINE_FLOORS, MINE_OPEN_LEVEL, PASSAGE_ROCK } from './constants'
import { MINE_ZONE } from './mineMaps'
import { MINE_REACH_TILES, MINE_REFUSAL, mineDay } from './mineRocks'
import {
  PASSAGE_REFUSAL,
  checkDescend,
  drawPassageSpot,
  emptyMineDoc,
  hasPassageRock,
  hitPassageRock,
  isPassageOpen,
  passageHitsToday,
  type MineDoc,
  type PassageHitResult,
} from './passage'
import { drawMineRocks, mineRockCells, mineZoneCells } from './rockDraw'

const T0 = Date.UTC(2026, 11, 18, 12)
const FLOOR = 3
const SPOT = { x: 10.5, y: 18.5 }

function miner(id: string, level = MINE_OPEN_LEVEL): PlayerDoc {
  const doc = createPlayerDoc({
    id,
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'mina', x: SPOT.x, y: SPOT.y },
    now: T0,
  })
  doc.progress.level = level
  doc.energy.current = doc.energy.max
  doc.energy.updatedAt = T0
  return doc
}

function hit(doc: PlayerDoc, mine: MineDoc, now = T0): PassageHitResult {
  const result = hitPassageRock(doc, mine, FLOOR, SPOT, SPOT, now)
  if (typeof result === 'string') throw new Error(`refused: ${result}`)
  return result
}

/** A zone over whole cells [u0, u1) x [v0, v1). */
const zone = (u0: number, v0: number, u1: number, v1: number, kind: string): MapZone => ({
  name: `${kind}-${u0}`,
  kind,
  area: [
    { x: u0, y: v0 },
    { x: u1, y: v0 },
    { x: u1, y: v1 },
    { x: u0, y: v1 },
  ],
})

/** The first band's zones (tools/make-mine-map.ts): rock zones and the two stair zones, never sharing a cell. */
const ZONES = [
  zone(7, 6, 12, 12, MINE_ZONE.rocks),
  zone(13, 7, 17, 11, MINE_ZONE.rocks),
  zone(4, 8, 6, 13, MINE_ZONE.rocks),
  zone(14, 20, 20, 23, MINE_ZONE.rocks),
  zone(7, 17, 12, 20, MINE_ZONE.stair),
  zone(18, 16, 21, 20, MINE_ZONE.stair),
]

describe('the passage rock (#183)', () => {
  it('opens after PASSAGE_ROCK.hits blows from everyone: two players need half each', () => {
    const mine = emptyMineDoc()
    const ana = miner('ana')
    const bia = miner('bia')
    const blowsEach = PASSAGE_ROCK.hits / 2
    let last: PassageHitResult | undefined
    for (let i = 0; i < blowsEach; i++) {
      expect(hit(ana, mine).opened).toBe(false)
      last = hit(bia, mine)
    }
    expect(last).toMatchObject({ hits: PASSAGE_ROCK.hits, hitsLeft: 0, opened: true })
    expect(isPassageOpen(mine, FLOOR, T0)).toBe(true)
    expect(hitPassageRock(ana, mine, FLOOR, SPOT, SPOT, T0)).toBe(PASSAGE_REFUSAL.open)
  })

  it('costs the hitter 1 energy and gives side-work XP, and no ore', () => {
    const mine = emptyMineDoc()
    const doc = miner('ana')
    const before = energyAt(doc.energy, T0)
    const items = doc.inventory.length
    const result = hit(doc, mine)
    expect(energyAt(doc.energy, T0)).toBe(before - PASSAGE_ROCK.energyPerHit)
    expect(result.xp).toBeGreaterThan(0)
    expect(doc.inventory).toHaveLength(items)
  })

  it('opens the stair for everyone on the floor until the 05:00 draw, and only on its own floor', () => {
    const mine = emptyMineDoc()
    const doc = miner('ana')
    for (let i = 0; i < PASSAGE_ROCK.hits; i++) hit(doc, mine)
    expect(isPassageOpen(mine, FLOOR + 1, T0)).toBe(false)
    const nextDay = T0 + 24 * HOUR_MS
    expect(mineDay(nextDay)).toBe(mineDay(T0) + 1)
    expect(passageHitsToday(mine, FLOOR, nextDay)).toBe(0)
    expect(isPassageOpen(mine, FLOOR, nextDay)).toBe(false)
  })

  it('refuses a blow from too far, without energy, or before the mine opens', () => {
    const mine = emptyMineDoc()
    const far = { x: SPOT.x + MINE_REACH_TILES + 0.1, y: SPOT.y }
    expect(hitPassageRock(miner('a'), mine, FLOOR, SPOT, far, T0)).toBe(MINE_REFUSAL.tooFar)
    const tired = miner('b')
    tired.energy.current = 0
    expect(hitPassageRock(tired, mine, FLOOR, SPOT, SPOT, T0)).toBe(MINE_REFUSAL.noEnergy)
    expect(hitPassageRock(miner('c', MINE_OPEN_LEVEL - 1), mine, FLOOR, SPOT, SPOT, T0)).toBe(MINE_REFUSAL.locked)
    expect(passageHitsToday(mine, FLOOR, T0)).toBe(0)
  })

  it('takes nobody down a shut stair or from too far; the deepest floor has none', () => {
    const mine = emptyMineDoc()
    expect(checkDescend(mine, FLOOR, SPOT, SPOT, T0)).toBe(PASSAGE_REFUSAL.closed)
    for (let i = 0; i < PASSAGE_ROCK.hits; i++) hit(miner(`m${i}`), mine)
    expect(checkDescend(mine, FLOOR, SPOT, SPOT, T0)).toBeNull()
    expect(checkDescend(mine, FLOOR, SPOT, { x: SPOT.x + 3, y: SPOT.y }, T0)).toBe(MINE_REFUSAL.tooFar)
    expect(hasPassageRock(MINE_FLOORS)).toBe(false)
    expect(checkDescend(mine, MINE_FLOORS, SPOT, SPOT, T0)).toBe(PASSAGE_REFUSAL.none)
  })

  it('stands in a stair zone, the same everywhere for a floor and day, never on a rock', () => {
    const stairCells = mineZoneCells({ zones: ZONES }, MINE_ZONE.stair)
    const rockCells = mineRockCells({ zones: ZONES })
    const inStair = (x: number, y: number) => stairCells.some((cell) => cell.u + 0.5 === x && cell.v + 0.5 === y)
    const day = mineDay(T0)
    const spots = new Set<string>()
    for (let d = day; d < day + 60; d++) {
      for (let floor = 1; floor < MINE_FLOORS; floor++) {
        const spot = drawPassageSpot(floor, d, stairCells)!
        expect(drawPassageSpot(floor, d, stairCells)).toEqual(spot)
        expect(inStair(spot.x, spot.y)).toBe(true)
        expect(drawMineRocks(floor, d, rockCells).some((rock) => rock.x === spot.x && rock.y === spot.y)).toBe(false)
        spots.add(`${spot.x},${spot.y}`)
      }
    }
    // The spot moves from day to day over the zones.
    expect(spots.size).toBeGreaterThan(stairCells.length / 2)
    expect(drawPassageSpot(MINE_FLOORS, day, stairCells)).toBeNull()
  })
})
