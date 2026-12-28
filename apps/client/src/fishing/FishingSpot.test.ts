import {
  createPlayerDoc,
  defaultStarterLook,
  MAP_ID,
  BITE_WINDOW_MS,
  CAST_ENERGY,
  FARM_COMMAND,
  FARM_REFUSAL,
  vec2,
  type CommandOutcome,
  type PlayerCommand,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { describe, expect, it, vi } from 'vitest'
import { SessionEvents, type FarmSession } from '../farm/FarmSession'
import type { Toast } from '../ui/kit/Toast'
import { FishingSpot, type FishingHooks } from './FishingSpot'

const { pop, mark, hide, draw } = vi.hoisted(() => ({ pop: vi.fn(), mark: vi.fn(), hide: vi.fn(), draw: vi.fn() }))
vi.mock('./FishingView', () => ({
  FishingView: class {
    drawLine = draw
    placeLine = vi.fn()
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
  draw.mockClear()
  const events = new SessionEvents()
  let seq = 0
  const run = vi.fn<FarmSession['run']>().mockImplementation(() => ({ ...accepted, seq: ++seq }))
  const delayedCall = vi.fn((_delay: number, _callback: () => void) => {})
  const now = vi.fn(() => 1000)
  const doc = createPlayerDoc({
    id: 'p',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'rio', world: { x: 0, y: 0 } },
    spawn: { mapId: MAP_ID.farm, x: 1, y: 1 },
    now: 0,
  })
  const lesson = {
    takesTap: vi.fn(() => false),
    introduce: vi.fn((done: () => void) => done()),
    advance: vi.fn(),
    show: vi.fn(),
    close: vi.fn(),
  }
  const session = { run, store: { now, doc }, on: events.on.bind(events) } as unknown as FarmSession
  const spent = vi.fn()
  const ready = vi.fn()
  const hooks = {
    lesson,
    spent,
    hooked: vi.fn(),
    closePanels: vi.fn(),
    rodReady: ready,
    toScreen: () => ({ x: 10, y: 20 }),
    noEnergy: vi.fn(),
    xp: { add: vi.fn(), flush: vi.fn() },
    play: vi.fn(),
    angler: { pose: vi.fn(), rodTip: vi.fn() },
    landed: vi.fn(),
  } as unknown as FishingHooks
  const spot = new FishingSpot(
    { time: { now: 0, delayedCall } } as unknown as Phaser.Scene,
    session,
    { show: vi.fn() } as unknown as Toast,
    hooks,
  )
  return {
    delayedCall,
    noEnergy: hooks.noEnergy,
    closePanels: hooks.closePanels,
    doc,
    now,
    lesson,
    run,
    events,
    spent,
    ready,
    spot,
    start: () => spot.cast(vec2(1, 1), vec2(2, 1)),
  }
}

describe('confirmed fishing feedback', () => {
  it('waits for Ana before running the first cast and skips the introduction after a confirmed cast', () => {
    const { lesson, run, start, spot, now, spent, events, doc } = setup()
    lesson.introduce.mockImplementation(() => {})
    expect(start()).toBe(true)
    now.mockReturnValue(60_000)
    spot.update(60_000)
    spot.tap()
    expect(lesson.advance).toHaveBeenCalledOnce()
    expect(spot.ownsTap).toBe(true)
    expect(start()).toBe(false)
    expect(run).not.toHaveBeenCalled()
    expect(spent).not.toHaveBeenCalled()
    const done = lesson.introduce.mock.calls[0]![0]
    done()
    done()
    expect(run).toHaveBeenCalledExactlyOnceWith({ type: FARM_COMMAND.cast, float: { x: 2, y: 1 } })
    expect(lesson.show).toHaveBeenLastCalledWith('wait')
    events.emit('answered', { type: FARM_COMMAND.cast }, accepted, 1)
    expect(spent).toHaveBeenCalledOnce()
    spot.cancel()
    doc.story.seen.push('ana:primeiro-arremesso')
    expect(start()).toBe(true)
    expect(lesson.introduce).toHaveBeenCalledOnce()
    expect(run).toHaveBeenCalledTimes(2)
  })

  it('cannot cast from a dismissed introduction', () => {
    const { lesson, run, start, spot } = setup()
    lesson.introduce.mockImplementation(() => {})
    start()
    spot.cancel()
    lesson.introduce.mock.calls[0]![0]()
    expect(run).not.toHaveBeenCalled()
    expect(spot.ownsTap).toBe(false)
  })

  it.each([0, 1, BITE_WINDOW_MS])('hooks at bite + %i ms before the next scene update', (offset) => {
    const { start, events, now, spot, run, lesson } = setup()
    expect(start()).toBe(true)
    events.emit('answered', { type: FARM_COMMAND.cast }, accepted, 1)
    now.mockReturnValue(cast.biteAt - 1)
    spot.update(16)
    // Input can arrive before update() has changed waiting into bite.
    now.mockReturnValue(cast.biteAt + offset)
    spot.tap()
    expect(run).toHaveBeenCalledTimes(1)
    expect(spot.state).toBe('fighting')
    expect(lesson.show).toHaveBeenLastCalledWith('fight')
  })

  // Clock sync estimates half a round trip, so even half milliseconds must stay outside the window.
  it.each([
    [-1, -1, -1],
    [-1, -0.5, -1],
    [-1, BITE_WINDOW_MS + 1, BITE_WINDOW_MS + 1],
    [BITE_WINDOW_MS, BITE_WINDOW_MS + 0.5, BITE_WINDOW_MS + 1],
  ])('reels outside the window between frames at %s and %s ms', (frame, tap, hookMs) => {
    const { start, events, now, spot, run, ready } = setup()
    start()
    events.emit('answered', { type: FARM_COMMAND.cast }, accepted, 1)
    now.mockReturnValue(cast.biteAt + frame)
    spot.update(16)
    now.mockReturnValue(cast.biteAt + tap)
    run.mockReturnValueOnce({
      refusal: null,
      catch: { fishId: cast.fishId, landed: false, escape: hookMs < 0 ? 'early' : 'late' },
    })
    spot.tap()
    expect(run).toHaveBeenLastCalledWith({ type: FARM_COMMAND.reel, hookMs, taps: [] })
    expect(spot.state).toBe('idle')
    expect(ready).toHaveBeenCalledOnce()
  })

  it('cues the strike before the bite and the fight only after hooking', () => {
    const { start, events, now, lesson, spot } = setup()
    expect(start()).toBe(true)
    events.emit('answered', { type: FARM_COMMAND.cast }, accepted, 1)
    expect(lesson.show).toHaveBeenLastCalledWith('wait')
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
    events.emit('answered', { type: FARM_COMMAND.cast }, accepted, 1)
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
    events.emit('answered', { type: FARM_COMMAND.cast }, accepted, 1)
    now.mockReturnValue(cast.biteAt)
    spot.update(16)
    now.mockReturnValue(cast.biteAt + BITE_WINDOW_MS + 1)
    draw.mockClear()
    spot.update(16)
    expect(mark.mock.calls).toEqual([[true], [false]])
    // The line went with the fish: drawn once more, it would stay on the water with nobody holding it.
    expect(draw).not.toHaveBeenCalled()
    events.emit('answered', { type: FARM_COMMAND.reel, hookMs: BITE_WINDOW_MS + 1, taps: [] }, { refusal: null }, 2)
    const next = { ...cast, spot: 'estrada', castAt: now(), biteAt: now() + 3000 }
    expect(start()).toBe(true)
    events.emit('answered', { type: FARM_COMMAND.cast }, { refusal: null, cast: next }, 3)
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
    const { doc, run, events, spent, ready, start } = setup()
    doc.story.seen.push('ana:primeiro-arremesso')
    run.mockReturnValueOnce({ refusal: FARM_REFUSAL.noEnergy })
    expect(start()).toBe(false)
    expect(start()).toBe(true)
    events.emit('refused', FARM_REFUSAL.noEnergy, { type: FARM_COMMAND.cast }, 1)
    expect(spent).not.toHaveBeenCalled()
    expect(ready).not.toHaveBeenCalled()
  })

  it('counts each accepted cast once and returns the rod only after the catch leaves', () => {
    const { run, events, spent, ready, spot, start } = setup()
    expect(start()).toBe(true)
    expect(spent).not.toHaveBeenCalled()
    events.emit('answered', { type: FARM_COMMAND.cast }, accepted, 1)
    expect(spent).toHaveBeenCalledWith(CAST_ENERGY, { x: 10, y: 20 })
    const landed: CommandOutcome = {
      refusal: null,
      catch: { fishId: 'lambari', landed: true, itemId: 'peixe-lambari', sizeCm: 12 },
    }
    run.mockReturnValueOnce({ ...landed, seq: 2 }).mockReturnValueOnce({ ...accepted, seq: 3 })
    spot.tap()
    events.emit('answered', { type: FARM_COMMAND.reel, hookMs: -2000, taps: [] }, landed, 2)
    expect(spent).toHaveBeenCalledTimes(1)
    expect(ready).not.toHaveBeenCalled()
    expect(spot.ownsTap).toBe(true)
    expect(start()).toBe(false)
    pop.mock.lastCall![2]({ x: 20, y: 10 })
    expect(ready).toHaveBeenCalledTimes(1)
    expect(spot.ownsTap).toBe(false)
    expect(start()).toBe(true)
    events.emit('answered', { type: FARM_COMMAND.cast }, accepted, 3)
    expect(spent).toHaveBeenCalledTimes(2)
  })
})

it('closes panels opened on the walk to the shore and never reels from a HUD or tutorial press', () => {
  const { start, spot, lesson, closePanels } = setup()
  expect(start()).toBe(true)
  expect(closePanels).toHaveBeenCalledTimes(1)
  const tap = vi.spyOn(spot, 'tap').mockImplementation(() => {})
  const pointer = {} as Phaser.Input.Pointer
  spot.pointerDown(pointer, [], true)
  lesson.takesTap.mockReturnValueOnce(true)
  spot.pointerDown(pointer, [], false)
  expect(tap).not.toHaveBeenCalled()
  spot.pointerDown(pointer, [], false)
  expect(tap).toHaveBeenCalledTimes(1)
})

describe('fishing replies follow the command sequence', () => {
  it('waits for the recast even when the cancelled cast lands at the same tile', () => {
    const { start, spot, events, now, spent } = setup()
    expect(start()).toBe(true)
    spot.tap()
    expect(start()).toBe(true)
    events.emit('answered', { type: FARM_COMMAND.cast }, accepted, 1)
    expect(spot.state).toBe('casting')
    const second = { ...cast, fishId: 'piau', seed: 3438, biteAt: 7000 }
    events.emit('answered', { type: FARM_COMMAND.cast }, { refusal: null, cast: second }, 2)
    expect(spent).toHaveBeenCalledTimes(2)
    now.mockReturnValue(second.biteAt)
    spot.tap()
    expect(spot.state).toBe('fighting')
  })

  it('only reports the refusal of the current cast', () => {
    const { start, spot, events, noEnergy } = setup()
    start()
    spot.cancel()
    start()
    events.emit('refused', FARM_REFUSAL.noEnergy, { type: FARM_COMMAND.cast }, 1)
    events.emit('refused', FARM_REFUSAL.noEnergy, undefined, 0)
    expect(spot.state).toBe('casting')
    expect(noEnergy).not.toHaveBeenCalled()
    events.emit('refused', FARM_REFUSAL.noEnergy, { type: FARM_COMMAND.cast }, 2)
    expect(spot.state).toBe('idle')
    expect(noEnergy).toHaveBeenCalledOnce()
  })

  it('releases a cast only when the recovery doc has consumed it', () => {
    const { start, spot, events } = setup()
    start()
    events.emit('resynced', 0)
    expect(spot.state).toBe('casting')
    events.emit('resynced', 1)
    expect(spot.ownsTap).toBe(false)
    expect(start()).toBe(true)
  })

  it('matches each reel retry independently and releases a recovered reel', () => {
    const { start, spot, events, delayedCall, run } = setup()
    start()
    events.emit('answered', { type: FARM_COMMAND.cast }, accepted, 1)
    spot.tap()
    const reel: PlayerCommand = { type: FARM_COMMAND.reel, hookMs: -2000, taps: [] }
    events.emit('refused', FARM_REFUSAL.tooSoon, { type: FARM_COMMAND.cast }, 1)
    expect(delayedCall).not.toHaveBeenCalled()
    expect(spot.ownsTap).toBe(true)
    events.emit('refused', FARM_REFUSAL.tooSoon, reel, 2)
    delayedCall.mock.calls[0]![1]()
    expect(run).toHaveBeenLastCalledWith(reel)
    events.emit('answered', reel, { refusal: null }, 2)
    events.emit('refused', FARM_REFUSAL.tooSoon, reel, 2)
    expect(delayedCall).toHaveBeenCalledOnce()
    expect(spot.ownsTap).toBe(true)
    events.emit('resynced', 3)
    expect(spot.ownsTap).toBe(false)
  })

  it('never sends a delayed retry against a fresh line', () => {
    const { start, spot, events, delayedCall, run } = setup()
    start()
    events.emit('answered', { type: FARM_COMMAND.cast }, accepted, 1)
    spot.tap()
    events.emit('refused', FARM_REFUSAL.tooSoon, { type: FARM_COMMAND.reel, hookMs: -2000, taps: [] }, 2)
    expect(start()).toBe(true)
    delayedCall.mock.calls[0]![1]()
    expect(run).toHaveBeenCalledTimes(3)
    expect(spot.state).toBe('casting')
  })
})
