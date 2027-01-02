import type { GameMap } from '@ff2/shared'
import { tileToWorld, vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { describe, expect, it } from 'vitest'
import { CoopHen } from './CoopHen'

const NEST = { x: 0.5, y: 1.5 }
const FEEDER = { x: 1.6, y: 0.5 }
const FRAME_MS = 16
const A_WHILE_MS = 60_000
const DAY = true
const NIGHT = false

/** A hen in a coop with nothing in its way, and what is seen of it. */
function henInCoop() {
  const seen = { cycle: '', x: 0, y: 0 }
  const sprite = {
    anims: { remove: () => undefined, create: () => undefined },
    depth: 0,
    setOrigin: () => sprite,
    setScale: () => sprite,
    setDepth: () => sprite,
    play(cycle: string) {
      seen.cycle = cycle
      return sprite
    },
    setPosition(x: number, y: number) {
      Object.assign(seen, { x, y })
      return sprite
    },
  }
  const sheet = {
    frames: { 'idle 0': { frame: { x: 0, y: 0, w: 10, h: 10 }, duration: 100 } },
    meta: { pivot: { x: 5, y: 9 }, frameTags: [] },
  }
  const scene = { add: { sprite: () => sprite }, cache: { json: { get: () => sheet } } }
  const map = { widthTiles: 5, heightTiles: 6, collision: { isBlockedAt: () => false } }
  const hen = new CoopHen(scene as unknown as Phaser.Scene, NEST, FEEDER, map as unknown as GameMap, 0, () => undefined)
  return { hen, seen }
}

const nest = tileToWorld(NEST.x, NEST.y, vec2())
const asleepInNest = { cycle: 'dormir-down', x: nest.x, y: nest.y }

describe('CoopHen', () => {
  it('is already asleep in its nest when the coop is entered by night', () => {
    const { hen, seen } = henInCoop()
    hen.update(FRAME_MS, NIGHT)
    expect(seen).toEqual(asleepInNest)
  })

  it('walks to its nest when night falls with somebody there', () => {
    const { hen, seen } = henInCoop()
    hen.update(FRAME_MS, DAY)
    hen.update(FRAME_MS, NIGHT)
    expect(seen.cycle).toMatch(/^walk-/)
    hen.update(A_WHILE_MS, NIGHT)
    expect(seen).toEqual(asleepInNest)
  })

  it('gets up to eat by night and goes back to sleep, and wakes by day', () => {
    const { hen, seen } = henInCoop()
    hen.update(FRAME_MS, NIGHT)
    hen.feed()
    hen.update(FRAME_MS, NIGHT)
    expect(seen.cycle).toMatch(/^correr-/)
    for (let ms = 0; ms < A_WHILE_MS; ms += FRAME_MS) hen.update(FRAME_MS, NIGHT)
    expect(seen).toEqual(asleepInNest)
    hen.update(FRAME_MS, DAY)
    expect(seen.cycle).toMatch(/^walk-/)
  })
})
