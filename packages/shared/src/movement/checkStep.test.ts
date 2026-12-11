import { describe, expect, it } from 'vitest'
import { CollisionGrid } from '../collision/CollisionGrid'
import { WALK_SPEED_TILES_PER_SECOND } from '../constants/movement'
import { StepBudget } from './checkStep'

const UPDATE_MS = 100

describe('server check of walking steps', () => {
  // Wide enough for 5 s of walking at full speed.
  const grid = new CollisionGrid(40, 40)

  it('lets a normal walk through, update after update', () => {
    const budget = new StepBudget(0)
    let x = 2
    for (let t = UPDATE_MS; t <= 5_000; t += UPDATE_MS) {
      const next = x + (WALK_SPEED_TILES_PER_SECOND * UPDATE_MS) / 1000
      expect(budget.allow(grid, { x, y: 2 }, { x: next, y: 2 }, t)).toBe(true)
      x = next
    }
  })

  it('refuses a dash, even after standing still for a long time', () => {
    const budget = new StepBudget(0)
    expect(budget.allow(grid, { x: 2, y: 2 }, { x: 12, y: 2 }, 60_000)).toBe(false)
  })

  it('refuses running steadily faster than walking', () => {
    const budget = new StepBudget(0)
    let x = 2
    let refused = false
    for (let t = UPDATE_MS; t <= 3_000 && !refused; t += UPDATE_MS) {
      const next = x + (2 * WALK_SPEED_TILES_PER_SECOND * UPDATE_MS) / 1000
      if (budget.allow(grid, { x, y: 2 }, { x: next, y: 2 }, t)) x = next
      else refused = true
    }
    expect(refused).toBe(true)
  })

  it('refuses standing inside something solid', () => {
    const solid = new CollisionGrid(20, 20)
    solid.blockPolygon([
      { x: 3, y: 1 },
      { x: 4, y: 1 },
      { x: 4, y: 3 },
      { x: 3, y: 3 },
    ])
    expect(new StepBudget(0).allow(solid, { x: 2.6, y: 2 }, { x: 3.5, y: 2 }, UPDATE_MS * 5)).toBe(false)
  })
})
