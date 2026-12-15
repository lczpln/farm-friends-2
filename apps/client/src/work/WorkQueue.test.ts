import { CollisionGrid, vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { describe, expect, it, vi } from 'vitest'
import { ACTION, WORK_IMPACT_MS } from '../constants/interaction'
import type { Player } from '../entities/Player'
import { WorkQueue, type WorkJob } from './WorkQueue'

function fakeImage(key: string) {
  const image = {
    x: 0,
    y: 0,
    visible: false,
    texture: { key },
    setDepth() {
      return image
    },
    setVisible(v: boolean) {
      image.visible = v
      return image
    },
    setPosition(x: number, y: number) {
      image.x = x
      image.y = y
      return image
    },
    setTexture(k: string) {
      image.texture = { key: k }
      return image
    },
    setAlpha() {
      return image
    },
    setScale() {
      return image
    },
  }
  return image
}

function fakeScene() {
  const tweenAdd = vi.fn(() => ({ stop: vi.fn() }))
  const scene = {
    add: { image: (_x: number, _y: number, key: string) => fakeImage(key) },
    tweens: { add: tweenAdd, killTweensOf: vi.fn() },
  } as unknown as Phaser.Scene
  return { scene, tweenAdd }
}

function fakePlayer(u: number, v: number): Player {
  return {
    position: vec2(u, v),
    isWalkingPath: false,
    stopPath: vi.fn(),
    face: vi.fn(),
    startWork: vi.fn(),
    endWork: vi.fn(),
    walkPath: vi.fn(),
  } as unknown as Player
}

describe('WorkQueue', () => {
  it('preserves fromDrag on a job until landing and skips the done-mark swell when refused', () => {
    const { scene, tweenAdd } = fakeScene()
    const landed: WorkJob[] = []
    const queue = new WorkQueue(scene, fakePlayer(2.5, 2.5), new CollisionGrid(6, 6), (job) => {
      landed.push(job)
      return false
    })

    queue.add({ u: 2, v: 2, action: ACTION.till, fromDrag: true })
    queue.update(WORK_IMPACT_MS.till!)

    expect(landed).toEqual([{ u: 2, v: 2, action: ACTION.till, fromDrag: true }])
    expect(tweenAdd).not.toHaveBeenCalled()
  })
})
