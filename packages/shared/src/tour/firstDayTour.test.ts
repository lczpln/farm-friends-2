import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { FARM_COMMAND, parsePlayerCommand, type PlayerCommand } from '../commands/farmCommand'
import { executeFarmCommand, type FarmState } from '../commands/farmState'
import { HOUR_MS } from '../constants/time'
import { GROUND_TERRAIN } from '../ground/constants'
import { Ground } from '../ground/Ground'
import { GroundTileset } from '../ground/GroundTileset'
import { makeTestTilesetData } from '../ground/testTileset'
import { addItem } from '../inventory/inventory'
import { cropById } from '../items/catalogue'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { tileKey } from '../player/PlayerDoc'
import { TOUR_STEP, isTourDone, type TourStep } from './firstDayTour'

const T0 = Date.UTC(2026, 11, 17, 12)
const SIZE = 6
const tileset = new GroundTileset(makeTestTilesetData(Object.values(GROUND_TERRAIN)))
const RIPE = T0 + cropById('rabanete')!.growMs + HOUR_MS

function newFarm(): FarmState {
  const doc = createPlayerDoc({
    id: 'p',
    look: defaultStarterLook('homem'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: T0,
  })
  addItem(doc.inventory, 'semente-rabanete', 3)
  return { doc, ground: new Ground(tileset, SIZE, SIZE) }
}

const till = (u: number, v: number): PlayerCommand => ({ type: FARM_COMMAND.till, u, v })
const plant = (u: number, v: number): PlayerCommand => ({ type: FARM_COMMAND.plant, u, v, seedId: 'semente-rabanete' })
const water = (u: number, v: number): PlayerCommand => ({ type: FARM_COMMAND.water, u, v })
const harvest = (u: number, v: number): PlayerCommand => ({ type: FARM_COMMAND.harvest, u, v })

/** Runs a command on the server's truth and returns the tour step after it. */
function step(farm: FarmState, command: PlayerCommand, now = T0): TourStep {
  executeFarmCommand(farm, command, now, undefined, () => 0)
  return farm.doc.tour.step
}

describe("Tio Cedinho's first-day tour", () => {
  it('walks a new farmer through sowing, watering, the wait, and the first sale, in order', () => {
    const farm = newFarm()
    expect(farm.doc.tour.step).toBe(TOUR_STEP.plant)
    expect(step(farm, till(1, 1))).toBe(TOUR_STEP.plant)
    expect(step(farm, plant(1, 1))).toBe(TOUR_STEP.water)
    expect(step(farm, water(1, 1))).toBe(TOUR_STEP.grow)
    expect(step(farm, harvest(1, 1), RIPE)).toBe(TOUR_STEP.ship)
    const stack = farm.doc.inventory.find((item) => item.itemId === 'rabanete')!
    const ship: PlayerCommand = { type: FARM_COMMAND.ship, itemId: 'rabanete', qty: 1, quality: stack.quality }
    expect(step(farm, ship, RIPE)).toBe(TOUR_STEP.done)
    expect(isTourDone(farm.doc)).toBe(true)
  })

  it('does not move on a refused command', () => {
    const farm = newFarm()
    expect(step(farm, plant(1, 1))).toBe(TOUR_STEP.plant)
  })

  it('keeps asking for the step on show while the player waters bare soil', () => {
    const farm = newFarm()
    step(farm, till(1, 1))
    step(farm, till(2, 2))
    expect(step(farm, water(2, 2))).toBe(TOUR_STEP.plant)
    step(farm, plant(1, 1))
    step(farm, till(3, 3))
    expect(step(farm, water(3, 3))).toBe(TOUR_STEP.water)
    expect(step(farm, water(1, 1))).toBe(TOUR_STEP.grow)
  })

  it('skips the watering step when the seed goes into soil that is already wet', () => {
    const farm = newFarm()
    step(farm, till(1, 1))
    step(farm, water(1, 1))
    expect(farm.doc.tiles[tileKey(1, 1)]!.wetUntil).toBeGreaterThan(T0)
    expect(step(farm, plant(1, 1))).toBe(TOUR_STEP.grow)
  })

  it('ends for good on Pular, which a player may send', () => {
    const farm = newFarm()
    const skip = parsePlayerCommand({ type: 'skipTour' })
    expect(skip).toEqual({ type: FARM_COMMAND.skipTour })
    expect(step(farm, skip!)).toBe(TOUR_STEP.done)
    step(farm, till(1, 1))
    expect(step(farm, plant(1, 1))).toBe(TOUR_STEP.done)
  })
})
