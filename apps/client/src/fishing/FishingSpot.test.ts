import { CAST_ENERGY, FARM_COMMAND, FARM_REFUSAL, vec2, type CommandOutcome } from '@ff2/shared'
import type Phaser from 'phaser'
import { describe, expect, it, vi } from 'vitest'
import { SessionEvents, type FarmSession } from '../farm/FarmSession'
import type { Toast } from '../ui/kit/Toast'
import { FishingSpot, type FishingHooks } from './FishingSpot'

const { pop } = vi.hoisted(() => ({ pop: vi.fn() }))
vi.mock('./FishingView', () => ({
  FishingView: class {
    placeLine = vi.fn()
    showLine = vi.fn()
    showBiteMark = vi.fn()
    showFight = vi.fn()
    hide = vi.fn()
    popCatch = pop
  },
}))

const cast = { spot: 'rio', castAt: 0, biteAt: 3000, fishId: 'lambari', seed: 1, sizeRoll: 0.5 }
const accepted = { refusal: null, cast } as const

function setup() {
  const events = new SessionEvents()
  const run = vi.fn<FarmSession['run']>().mockReturnValue(accepted)
  const session = { run, store: { now: () => 1000 }, on: events.on.bind(events) } as unknown as FarmSession
  const spent = vi.fn()
  const ready = vi.fn()
  const hooks = {
    spent,
    rodReady: ready,
    toScreen: () => ({ x: 10, y: 20 }),
    noEnergy: vi.fn(),
    xp: { add: vi.fn(), flush: vi.fn() },
    play: vi.fn(),
    angler: { pose: vi.fn() },
    landed: vi.fn(),
  } as unknown as FishingHooks
  const spot = new FishingSpot(
    { time: { now: 0 } } as Phaser.Scene,
    session,
    { show: vi.fn() } as unknown as Toast,
    hooks,
  )
  return { run, events, spent, ready, spot, start: () => spot.cast(vec2(1, 1), vec2(2, 1)) }
}

describe('confirmed fishing feedback', () => {
  it('shows no deduction on a local or a server refusal', () => {
    const { run, events, spent, ready, start } = setup()
    run.mockReturnValueOnce({ refusal: FARM_REFUSAL.noEnergy })
    expect(start()).toBe(false)
    expect(start()).toBe(true)
    events.emit('refused', FARM_REFUSAL.noEnergy)
    expect(spent).not.toHaveBeenCalled()
    expect(ready).not.toHaveBeenCalled()
  })

  it('counts each accepted cast once and returns the rod only after the catch leaves', () => {
    const { run, events, spent, ready, spot, start } = setup()
    expect(start()).toBe(true)
    expect(spent).not.toHaveBeenCalled()
    events.emit('answered', { type: FARM_COMMAND.cast }, accepted)
    expect(spent).toHaveBeenCalledWith(CAST_ENERGY, { x: 10, y: 20 })
    const landed: CommandOutcome = {
      refusal: null,
      catch: { fishId: 'lambari', landed: true, itemId: 'peixe-lambari', sizeCm: 12 },
    }
    run.mockReturnValueOnce(landed)
    spot.tap()
    events.emit('answered', { type: FARM_COMMAND.reel, hookMs: -2000, taps: [] }, landed)
    expect(spent).toHaveBeenCalledTimes(1)
    expect(ready).not.toHaveBeenCalled()
    expect(spot.ownsTap).toBe(true)
    expect(start()).toBe(false)
    pop.mock.lastCall![2]({ x: 20, y: 10 })
    expect(ready).toHaveBeenCalledTimes(1)
    expect(spot.ownsTap).toBe(false)
    expect(start()).toBe(true)
    events.emit('answered', { type: FARM_COMMAND.cast }, accepted)
    expect(spent).toHaveBeenCalledTimes(2)
  })
})
