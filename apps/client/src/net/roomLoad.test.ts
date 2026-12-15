import { FARM_MSG, type DocMessage, type FarmerView, type Ground, type WildSpots } from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { JOIN_DOC_TIMEOUT_MS } from '../constants/net'
import { GameClock } from '../state/GameClock'
import { OwnerFarmSession, VisitorFarmSession } from './OnlineFarmSession'
import { ownFarmer } from './ownFarmer'
import { waitForDoc } from './roomLoad'

interface Signal<Fn extends (...args: never[]) => void> {
  (fn: Fn): Signal<Fn>
  remove: (fn: Fn) => void
  handlers: Set<Fn>
  fire: (...args: Parameters<Fn>) => void
}

function makeSignal<Fn extends (...args: never[]) => void>(): Signal<Fn> {
  const handlers = new Set<Fn>()
  const signal = ((fn: Fn) => {
    handlers.add(fn)
    return signal
  }) as Signal<Fn>
  signal.remove = (fn: Fn) => {
    handlers.delete(fn)
  }
  signal.handlers = handlers
  signal.fire = (...args: Parameters<Fn>) => {
    for (const fn of [...handlers]) fn(...args)
  }
  return signal
}

function makeFakeRoom(sessionId = 'me') {
  const messageHandlers = new Map<string, Set<(payload: unknown) => void>>()
  const onLeave = makeSignal<(code: number, reason?: string) => void>()
  const onStateChange = makeSignal<(state: unknown) => void>()
  const onReconnect = makeSignal<() => void>()
  const leave = vi.fn(() => Promise.resolve(1000))
  const send = vi.fn()

  const room = {
    sessionId,
    state: {},
    leaveCode: undefined as number | undefined,
    connection: { isOpen: true },
    onMessage(type: string, handler: (payload: unknown) => void) {
      let set = messageHandlers.get(type)
      if (!set) {
        set = new Set()
        messageHandlers.set(type, set)
      }
      set.add(handler)
      return () => {
        set.delete(handler)
      }
    },
    onLeave,
    onStateChange,
    onReconnect,
    leave,
    send,
  }

  return {
    room: room as unknown as Room,
    raw: room,
    onLeave,
    onStateChange,
    leave,
    handlerCount: (type: string) => messageHandlers.get(type)?.size ?? 0,
    emitMessage: (type: string, payload: unknown) => {
      for (const fn of [...(messageHandlers.get(type) ?? [])]) fn(payload)
    },
    drop: (code = 1006) => {
      room.leaveCode = code
      onLeave.fire(code)
    },
  }
}

const sampleDoc = { serverTime: 1000, doc: {} } as unknown as DocMessage

describe('room load timeout and drop handling', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('waitForDoc resolves and removes the doc and onLeave handlers', async () => {
    const fake = makeFakeRoom()
    const pending = waitForDoc(fake.room)
    expect(fake.handlerCount(FARM_MSG.doc)).toBe(1)
    expect(fake.onLeave.handlers.size).toBe(1)

    fake.emitMessage(FARM_MSG.doc, sampleDoc)
    await expect(pending).resolves.toBe(sampleDoc)
    expect(fake.handlerCount(FARM_MSG.doc)).toBe(0)
    expect(fake.onLeave.handlers.size).toBe(0)
  })

  it('waitForDoc rejects when the room drops while loading and cleans up handlers', async () => {
    const fake = makeFakeRoom()
    const pending = waitForDoc(fake.room)
    fake.drop(1006)
    await expect(pending).rejects.toThrow(/room left while loading/i)
    expect(fake.handlerCount(FARM_MSG.doc)).toBe(0)
    expect(fake.onLeave.handlers.size).toBe(0)
  })

  it('waitForDoc rejects after JOIN_DOC_TIMEOUT_MS and cleans up handlers', async () => {
    vi.useFakeTimers()
    const fake = makeFakeRoom()
    const pending = waitForDoc(fake.room)
    vi.advanceTimersByTime(JOIN_DOC_TIMEOUT_MS)
    await expect(pending).rejects.toThrow(/timed out/i)
    expect(fake.handlerCount(FARM_MSG.doc)).toBe(0)
    expect(fake.onLeave.handlers.size).toBe(0)
  })

  it('ownFarmer rejects on room drop and removes its state change listener', async () => {
    const fake = makeFakeRoom('farmer-1')
    const pending = ownFarmer(fake.room)
    expect(fake.onStateChange.handlers.size).toBe(1)
    expect(fake.onLeave.handlers.size).toBe(1)

    fake.drop(1006)
    await expect(pending).rejects.toThrow(/room left while loading/i)
    expect(fake.onStateChange.handlers.size).toBe(0)
    expect(fake.onLeave.handlers.size).toBe(0)
  })

  it('ownFarmer resolves once the farmer appears in state and cleans up listeners', async () => {
    const fake = makeFakeRoom('farmer-1')
    const pending = ownFarmer(fake.room)
    const view = { name: 'Lu', look: '', x: 5, y: 6, facing: 'down', moving: false } as FarmerView
    fake.onStateChange.fire({ farmers: new Map([['farmer-1', view]]) })

    await expect(pending).resolves.toBe(view)
    expect(fake.onStateChange.handlers.size).toBe(0)
    expect(fake.onLeave.handlers.size).toBe(0)
  })

  it('OwnerFarmSession.start and VisitorFarmSession.start reject on drop and clean up listeners', async () => {
    vi.stubGlobal('window', globalThis)
    vi.stubGlobal('document', { addEventListener: vi.fn(), removeEventListener: vi.fn() })
    const ground = {} as Ground
    const wilds = {} as WildSpots

    const ownerFake = makeFakeRoom()
    const ownerStart = OwnerFarmSession.start(ownerFake.room, new GameClock(), ground, wilds)
    ownerFake.drop(1006)
    await expect(ownerStart).rejects.toThrow(/room left while loading/i)
    expect(ownerFake.handlerCount(FARM_MSG.doc)).toBe(0)
    expect(ownerFake.handlerCount(FARM_MSG.applied)).toBe(0)
    expect(ownerFake.onLeave.handlers.size).toBe(0)
    expect(ownerFake.leave).toHaveBeenCalledTimes(1)

    const visitorFake = makeFakeRoom()
    const visitorStart = VisitorFarmSession.start(visitorFake.room, new GameClock(), ground, wilds)
    visitorFake.drop(1006)
    await expect(visitorStart).rejects.toThrow(/room left while loading/i)
    expect(visitorFake.handlerCount(FARM_MSG.doc)).toBe(0)
    expect(visitorFake.onLeave.handlers.size).toBe(0)
    expect(visitorFake.leave).toHaveBeenCalledTimes(1)
  })
})
