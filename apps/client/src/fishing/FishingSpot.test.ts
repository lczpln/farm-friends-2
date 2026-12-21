import { BITE_WINDOW_MS, CAST_ENERGY, FARM_COMMAND, FARM_REFUSAL, vec2, type CommandOutcome } from '@ff2/shared'
import type Phaser from 'phaser'
import { describe, expect, it, vi } from 'vitest'
import { SessionEvents, type FarmSession } from '../farm/FarmSession'
import type { Toast } from '../ui/kit/Toast'
import { FishingSpot, type FishingHooks } from './FishingSpot'

const { pop, mark, hide } = vi.hoisted(() => ({ pop: vi.fn(), mark: vi.fn(), hide: vi.fn() }))
vi.mock('./FishingView', () => ({
  FishingView: class {
    drawLine = vi.fn()
    placeLine = vi.fn()
    showLine = vi.fn()
    showBiteMark = mark
    showFight = vi.fn()
    hide = hide
    popCatch = pop
  },
}))

const cast = { spot: 'rio', castAt: 0, biteAt: 3000, fishId: 'lambari', seed: 1, sizeRoll: 0.5 }
const accepted = { refusal: null, cast } as const

function setup() {
  mark.mockClear()
  hide.mockClear()
  const events = new SessionEvents()
  const run = vi.fn<FarmSession['run']>().mockReturnValue(accepted)
  const now = vi.fn(() => 1000)
  const doc = { story: { seen: [] }, fishing: { album: {} }, tools: { tiers: { vara: 0 } } }
  const lesson = { show: vi.fn(), close: vi.fn() }
  const session = { run, store: { now, doc }, on: events.on.bind(events) } as unknown as FarmSession
  const spent = vi.fn()
  const ready = vi.fn()
  const hooks = {
    lesson,
    spent,
    rodReady: ready,
    toScreen: () => ({ x: 10, y: 20 }),
    noEnergy: vi.fn(),
    xp: { add: vi.fn(), flush: vi.fn() },
    play: vi.fn(),
    angler: { pose: vi.fn(), rodTip: vi.fn() },
    landed: vi.fn(),
  } as unknown as FishingHooks
  const spot = new FishingSpot(
    { time: { now: 0 } } as Phaser.Scene,
    session,
    { show: vi.fn() } as unknown as Toast,
    hooks,
  )
  return { now, lesson, run, events, spent, ready, spot, start: () => spot.cast(vec2(1, 1), vec2(2, 1)) }
}

describe('confirmed fishing feedback', () => {
  it('cues the strike before the bite and the fight only after hooking', () => {
    const { start, events, now, lesson, spot } = setup()
    expect(start()).toBe(true)
    events.emit('answered', { type: FARM_COMMAND.cast }, accepted)
    expect(lesson.show).toHaveBeenLastCalledWith('cast')
    spot.update(16)
    expect(lesson.show).toHaveBeenLastCalledWith('wait')
    now.mockReturnValue(cast.biteAt - 500)
    spot.update(16)
    expect(lesson.show).toHaveBeenLastCalledWith('strike')
    now.mockReturnValue(cast.biteAt)
    spot.update(16)
    expect(lesson.show).toHaveBeenLastCalledWith('strike')
    spot.tap()
    expect(lesson.show).toHaveBeenLastCalledWith('fight')
  })

  it('shows one cue from the first through the last actionable frame, then hides on hook', () => {
    const { start, events, now, spot } = setup()
    start()
    events.emit('answered', { type: FARM_COMMAND.cast }, accepted)
    now.mockReturnValue(cast.biteAt - 1)
    spot.update(16)
    expect(mark).not.toHaveBeenCalled()
    now.mockReturnValue(cast.biteAt)
    spot.update(16)
    expect(mark.mock.calls).toEqual([[true]])
    now.mockReturnValue(cast.biteAt + BITE_WINDOW_MS)
    spot.update(16)
    expect(mark.mock.calls).toEqual([[true]])
    spot.tap()
    expect(mark.mock.calls).toEqual([[true], [false]])
  })

  it('clears the cue on a miss, waits through a recast and clears on cancellation', () => {
    const { start, events, now, spot } = setup()
    start()
    events.emit('answered', { type: FARM_COMMAND.cast }, accepted)
    now.mockReturnValue(cast.biteAt)
    spot.update(16)
    now.mockReturnValue(cast.biteAt + BITE_WINDOW_MS + 1)
    spot.update(16)
    expect(mark.mock.calls).toEqual([[true], [false]])
    const next = { ...cast, spot: 'lagoa', castAt: now(), biteAt: now() + 3000 }
    expect(start()).toBe(true)
    events.emit('answered', { type: FARM_COMMAND.cast }, { refusal: null, cast: next })
    spot.update(16)
    expect(mark).toHaveBeenCalledTimes(2)
    now.mockReturnValue(next.biteAt)
    spot.update(16)
    expect(mark.mock.calls).toEqual([[true], [false], [true]])
    hide.mockClear()
    spot.cancel()
    expect(hide).toHaveBeenCalledOnce()
  })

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
