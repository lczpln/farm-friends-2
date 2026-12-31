import { CloseCode, type Room } from '@colyseus/sdk'
import { FARM_CLOSE } from '@ff2/shared'
import type Phaser from 'phaser'
import { afterEach, expect, it, vi } from 'vitest'
import { RESUME_PING_TIMEOUT_MS } from '../constants/net'
import { ConnectionWatch, type ConnectionViews } from './ConnectionWatch'

function setup(comesInAgain = false) {
  vi.useFakeTimers()
  const doc = Object.assign(new EventTarget(), { visibilityState: 'hidden' })
  vi.stubGlobal('document', doc)
  vi.stubGlobal('window', globalThis)
  let reconnect!: () => void
  let drop!: () => void
  let leave!: (code: number) => void
  let ack!: () => void
  let shutdown!: () => void
  const close = vi.fn()
  const room = {
    onDrop: (f: typeof drop) => {
      drop = f
    },
    onReconnect: (f: typeof reconnect) => {
      reconnect = f
    },
    onLeave: (f: typeof leave) => {
      leave = f
    },
    reconnection: { isReconnecting: false },
    connection: { close },
    ping: (f: typeof ack) => {
      ack = f
    },
  }
  const input = { enabled: true, keyboard: { enabled: true } }
  const scene = {
    input,
    events: {
      once: (_: string, f: typeof shutdown) => {
        shutdown = f
      },
    },
    time: { addEvent: () => ({ remove: vi.fn() }) },
  }
  const takenOver = { show: vi.fn() }
  const views = {
    toast: { hold: vi.fn(), hide: vi.fn() },
    veil: { show: vi.fn(), hide: vi.fn() },
    takenOver: { get: () => takenOver },
  }
  const lost = vi.fn()
  const watch = new ConnectionWatch(
    scene as unknown as Phaser.Scene,
    room as unknown as Room,
    views as unknown as ConnectionViews,
    lost,
    undefined,
    comesInAgain,
  )
  const resume = () => {
    doc.visibilityState = 'visible'
    doc.dispatchEvent(new Event('visibilitychange'))
  }
  return {
    input,
    watch,
    lost,
    views,
    takenOver,
    resume,
    close,
    leave,
    drop,
    reconnect,
    reply: () => ack,
    ack: () => ack(),
    shutdown,
  }
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('holds input until a live answer, regardless of time asleep', () => {
  const s = setup()
  vi.advanceTimersByTime(120000)
  s.resume()
  expect(s.input.enabled).toBe(false)
  expect(s.input.keyboard.enabled).toBe(false)
  s.ack()
  expect(s.watch.blocksPlay).toBe(false)
  expect(s.input.enabled).toBe(true)
  expect(s.input.keyboard.enabled).toBe(true)
  expect(s.lost).not.toHaveBeenCalled()
  expect(s.views.toast.hold).not.toHaveBeenCalled()
})
it('a silent socket may reconnect, but a stale reply never releases a lost seat', () => {
  const s = setup()
  s.resume()
  vi.advanceTimersByTime(RESUME_PING_TIMEOUT_MS)
  expect(s.close).toHaveBeenCalledWith(CloseCode.MAY_TRY_RECONNECT)
  expect(s.watch.state).toBe('reconnecting')
  s.leave(CloseCode.FAILED_TO_RECONNECT)
  s.ack()
  expect(s.input.enabled).toBe(false)
  expect(s.watch.state).toBe('recovering')
  expect(s.lost).toHaveBeenCalledTimes(1)
})
it('an explicit replacement wins over wake and splash completion', () => {
  const s = setup()
  s.watch.setCovered(true)
  s.resume()
  s.leave(FARM_CLOSE.replaced)
  s.ack()
  s.watch.setCovered(false)
  expect(s.watch.state).toBe('replaced')
  expect(s.input.enabled).toBe(true)
  expect(s.input.keyboard.enabled).toBe(false)
  expect(s.takenOver.show).toHaveBeenCalledOnce()
  expect(s.lost).not.toHaveBeenCalled()
})
it('travel cancels a pending probe and ignores a departing room', () => {
  const s = setup()
  s.resume()
  s.shutdown()
  s.leave(CloseCode.FAILED_TO_RECONNECT)
  s.resume()
  vi.advanceTimersByTime(RESUME_PING_TIMEOUT_MS)
  expect(s.close).not.toHaveBeenCalled()
  expect(s.lost).not.toHaveBeenCalled()
})

it('a seat refused immediately on wake jumps directly to recovery without a toast', () => {
  const s = setup()
  s.resume()
  s.drop()
  expect(s.input.enabled).toBe(false)
  s.leave(CloseCode.FAILED_TO_RECONNECT)
  expect(s.lost).toHaveBeenCalledOnce()
  vi.advanceTimersByTime(RESUME_PING_TIMEOUT_MS)
  expect(s.views.toast.hold).not.toHaveBeenCalled()
})

it('a second drop invalidates even a slow probe that has shown the notice', async () => {
  const s = setup()
  s.resume()
  const staleReply = s.reply()
  vi.advanceTimersByTime(RESUME_PING_TIMEOUT_MS / 2)
  expect(s.watch.state).toBe('reconnecting')
  s.drop()
  s.reconnect()
  await Promise.resolve()
  expect(s.reply()).not.toBe(staleReply)
  staleReply()
  expect(s.input.enabled).toBe(false)
  s.ack()
  expect(s.input.enabled).toBe(true)
  vi.advanceTimersByTime(RESUME_PING_TIMEOUT_MS)
  expect(s.close).not.toHaveBeenCalled()
})

it('a map that comes in again after a drop never plays on where it was', () => {
  const s = setup(true)
  s.drop()
  s.reconnect()
  expect(s.lost).toHaveBeenCalledOnce()
  expect(s.watch.state).toBe('recovering')
  expect(s.input.enabled).toBe(false)
})
