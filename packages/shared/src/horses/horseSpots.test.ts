import { describe, expect, it } from 'vitest'
import { CollisionGrid } from '../collision/CollisionGrid'
import { CALLED_HORSE_TILES, HORSES_APART_TILES, STEP_DOWN_TILES } from '../constants/horses'
import { fenceLines, gardenFencePieces } from '../farming/gardenFence'
import type { Vec2 } from '../iso/vector'
import { broughtHorseSpot, calledHorseSpot, canHorseWait, getOff, type HorseGround } from './horseSpots'

const FIELD = { u: 6, v: 6 }
const GARDEN = fenceLines(FIELD)
const apart = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y)

function block(grid: CollisionGrid, u0: number, v0: number, u1: number, v1: number): void {
  grid.blockPolygon([
    { x: u0, y: v0 },
    { x: u1, y: v0 },
    { x: u1, y: v1 },
    { x: u0, y: v1 },
  ])
}

/** Open ground with the fenced garden on it. */
function farmGround(): HorseGround {
  const grid = new CollisionGrid(24, 24)
  for (const { footprint } of gardenFencePieces(FIELD)) grid.blockPolygon(footprint)
  return { grid, gardens: [GARDEN] }
}

describe('getting off a horse (#888)', () => {
  it('leaves the horse where it is and lands the farmer beside it, on the side the player sees', () => {
    const at = { x: 3, y: 18 }
    const { horse, farmer } = getOff(farmGround(), at, 'right')
    expect(horse).toEqual(at)
    expect(apart(horse, farmer)).toBeCloseTo(STEP_DOWN_TILES)
    // Down on the screen: nearer the viewer than the horse.
    expect(farmer.x + farmer.y).toBeGreaterThan(at.x + at.y)
  })

  it('lands on the side of what the farmer gets off for, never having to go round the horse', () => {
    const at = { x: 12, y: 12 }
    const tree = { x: 10, y: 10 }
    const { farmer } = getOff({ grid: new CollisionGrid(24, 24) }, at, 'right', tree)
    expect(apart(farmer, tree)).toBeLessThan(apart(at, tree))
  })

  it('lands at its tail when something stands on the near side, not where the horse would hide the farmer', () => {
    const at = { x: 12, y: 12 }
    const grid = new CollisionGrid(24, 24)
    block(grid, 12.5, 12.5, 14, 14)
    const { farmer } = getOff({ grid }, at, 'right')
    expect(apart(farmer, at)).toBeCloseTo(STEP_DOWN_TILES)
    // Nearer the viewer than the horse.
    expect(farmer.x + farmer.y).toBeGreaterThan(at.x + at.y)
    // Left of a horse that looks right on the screen.
    expect(farmer.x - farmer.y).toBeLessThan(at.x - at.y)
  })

  it('is seen beside a horse that looks at the water it was ridden up to', () => {
    const at = { x: 12, y: 12 }
    const grid = new CollisionGrid(24, 24)
    block(grid, 0, 13, 24, 24)
    block(grid, 13, 12, 14, 13)
    const { farmer } = getOff({ grid }, at, 'down-left', { x: 12, y: 13.5 })
    expect(apart(farmer, at)).toBeCloseTo(STEP_DOWN_TILES)
    // No further from the viewer than the horse.
    expect(farmer.x + farmer.y).toBeCloseTo(at.x + at.y)
  })

  it('never leaves the horse in the garden: it walks out of the gate and the farmer stays', () => {
    const ground = farmGround()
    const at = { x: GARDEN.u0 + 1.5, y: GARDEN.v1 - 0.5 }
    const { horse, farmer } = getOff(ground, at, 'up')
    expect(farmer).toEqual(at)
    expect(canHorseWait(ground, horse)).toBe(true)
    expect(horse.y).toBeGreaterThan(GARDEN.v1)
  })

  it('keeps two horses apart at the same door', () => {
    const grid = new CollisionGrid(24, 24)
    const door = { x: 12, y: 12 }
    const first = getOff({ grid }, door, 'up').horse
    const second = getOff({ grid, others: [first] }, door, 'up').horse
    expect(apart(first, second)).toBeGreaterThanOrEqual(HORSES_APART_TILES)
  })

  it('never sends the horse across a wall with no way round', () => {
    const grid = new CollisionGrid(24, 24)
    // A closed yard with room for nobody else's horse.
    block(grid, 9, 9, 15, 10)
    block(grid, 9, 14, 15, 15)
    block(grid, 9, 9, 10, 15)
    block(grid, 14, 9, 15, 15)
    const others = [11, 12, 13].flatMap((x) => [11, 12, 13].map((y) => ({ x, y })))
    const at = { x: 12.3, y: 12.3 }
    expect(getOff({ grid, others }, at, 'up').horse).toEqual(at)
  })
})

describe('a called horse (#888)', () => {
  const caller = { x: 12, y: 12 }

  it('comes to a halt before whoever called it, or on another side where something stands', () => {
    const open = calledHorseSpot({ grid: new CollisionGrid(24, 24) }, caller, 'right')
    expect(apart(open, caller)).toBeCloseTo(CALLED_HORSE_TILES)
    const grid = new CollisionGrid(24, 24)
    block(grid, open.x - 0.5, open.y - 0.5, open.x + 0.5, open.y + 0.5)
    const ground = { grid }
    const beside = calledHorseSpot(ground, caller, 'right')
    expect(canHorseWait(ground, beside)).toBe(true)
    expect(apart(beside, caller)).toBeCloseTo(CALLED_HORSE_TILES)
  })

  it('waits outside the fence of the garden the farmer called it from', () => {
    const ground = farmGround()
    const spot = calledHorseSpot(ground, { x: GARDEN.u0 + 1.5, y: GARDEN.v0 + 1.5 }, 'down')
    expect(canHorseWait(ground, spot)).toBe(true)
  })
})

describe('a horse brought out of the stable (#888)', () => {
  const rider = { x: 12, y: 12 }
  const yard = { x: 6, y: 16 }
  const depth = ({ x, y }: Vec2) => x + y

  it('stops level with its rider on the screen, where neither hides the other, and off whoever stands there', () => {
    const grid = new CollisionGrid(24, 24)
    const spot = broughtHorseSpot({ grid }, rider, yard)
    expect(apart(spot, rider)).toBeCloseTo(CALLED_HORSE_TILES)
    expect(depth(spot)).toBeCloseTo(depth(rider))
    const other = broughtHorseSpot({ grid, others: [spot] }, rider, yard)
    expect(apart(other, spot)).toBeGreaterThanOrEqual(HORSES_APART_TILES)
    expect(depth(other)).toBeCloseTo(depth(rider))
  })

  it('waits in the yard when there is no room beside its rider', () => {
    const grid = new CollisionGrid(24, 24)
    block(grid, 10, 10, 11.6, 14)
    block(grid, 12.4, 10, 14, 14)
    block(grid, 10, 10, 14, 11.6)
    block(grid, 10, 12.4, 14, 14)
    expect(broughtHorseSpot({ grid }, rider, yard)).toEqual(yard)
  })
})
