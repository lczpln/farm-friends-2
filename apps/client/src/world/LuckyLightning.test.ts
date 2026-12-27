import type Phaser from 'phaser'
import { expect, it, vi } from 'vitest'
import { FARM_MSG, type LightningNotice } from '@ff2/shared'
import type { Player } from '../entities/Player'
import type { ListenableRoom } from '../net/onRoomMessage'
import { LuckyLightning } from './LuckyLightning'

const labels = vi.hoisted(() => ({ rise: vi.fn(), riseThenFly: vi.fn() }))
vi.mock('phaser', () => ({
  default: { Math: { Clamp: (n: number, min: number, max: number) => Math.max(min, Math.min(max, n)) } },
}))
vi.mock('../ui/kit/FloatingLabels', () => ({
  FloatingLabels: class {
    rise = labels.rise
    riseThenFly = labels.riseThenFly
  },
}))
vi.mock('../ui/kit/feel', () => ({ prefersReducedMotion: () => true }))

it('reserves only the live energy gain until the label ends, including repeat hits and a full bar', () => {
  const calls: (() => void)[] = []
  const scene = {
    events: { once: vi.fn() },
    time: { now: 10, delayedCall: (_ms: number, run: () => void) => calls.push(run) },
    scale: { width: 960, height: 540 },
    cameras: { main: { worldView: { x: 80, y: 150 }, zoom: 2 } },
  } as unknown as Phaser.Scene
  const player = { sprite: { x: 280, y: 340 }, headAboveFoot: 45 } as Player
  const host = { blocked: vi.fn(() => false), play: vi.fn(), energyCentre: () => ({ x: 120, y: 35 }), land: vi.fn() }
  const fx = new LuckyLightning(scene, player, host)
  const stop = vi.fn()
  let receive!: (hit: LightningNotice) => void
  fx.listen({
    onMessage(type: string, fn: typeof receive) {
      expect(type).toBe(FARM_MSG.lightning)
      receive = fn
      return stop
    },
  } as unknown as ListenableRoom)
  expect(scene.events.once).toHaveBeenCalledWith('shutdown', stop)
  expect(fx.busy).toBe(false)
  expect(fx.feet()).toEqual({ x: 400, y: 380 })
  for (const energy of [20, 3, 0]) {
    receive({ energy })
    expect(fx.busy).toBe(true)
    expect(fx.inFlight).toBe(energy)
    while (calls.length) calls.shift()!()
    expect(fx.inFlight).toBe(0)
    expect(fx.busy).toBe(false)
  }
  expect(labels.rise.mock.calls.map(([text]) => text)).toEqual(['+20', '+3', 'Energia cheia'])
  expect(labels.riseThenFly).not.toHaveBeenCalled()
  expect(host.land).toHaveBeenCalledTimes(3)
  host.blocked.mockReturnValue(true)
  host.play.mockClear()
  receive({ energy: 5 })
  expect(labels.rise.mock.lastCall?.[0]).toBe('+5')
  expect(host.play).not.toHaveBeenCalled()
})
