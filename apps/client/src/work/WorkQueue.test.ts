import { CollisionGrid, ORCHARD, tileToWorld, vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { describe, expect, it, vi } from 'vitest'
import { DEPTH } from '../constants/depth'
import {
  ACTION,
  WORK_DURATION_MS,
  WORK_IMPACT_MS,
  WORK_MARK_DONE,
  WORK_MARK_DONE_POOL,
} from '../constants/interaction'
import type { Player } from '../entities/Player'
import { WorkQueue, type WorkJob } from './WorkQueue'

function fakeImage(key: string) {
  const image = {
    x: 0,
    y: 0,
    depth: 0,
    visible: false,
    texture: { key },
    setDepth(depth: number) {
      image.depth = depth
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
    scaleX: 1,
    setScale(scale: number) {
      image.scaleX = scale
      return image
    },
  }
  return image
}

function fakeScene() {
  const tweenAdd = vi.fn((_: { targets: unknown; scale?: number }) => ({ stop: vi.fn() }))
  const images: ReturnType<typeof fakeImage>[] = []
  const addImage = (_x: number, _y: number, key: string) => {
    const image = fakeImage(key)
    images.push(image)
    return image
  }
  const scene = {
    add: { image: addImage },
    textures: { exists: () => true },
    tweens: { add: tweenAdd, killTweensOf: vi.fn() },
  } as unknown as Phaser.Scene
  return { scene, tweenAdd, shown: () => images.filter(({ visible }) => visible) }
}

function fakePlayer(u: number, v: number): Player {
  const player = {
    position: vec2(u, v),
    sprite: tileToWorld(u, v, vec2()),
    isWalkingPath: false,
    stopPath: vi.fn(() => {
      player.isWalkingPath = false
    }),
    face: vi.fn(),
    startWork: vi.fn(),
    endWork: vi.fn(),
    walkPath: vi.fn(() => {
      player.isWalkingPath = true
    }),
  }
  return player as unknown as Player
}

describe('WorkQueue', () => {
  it.each([2.5, 3.2])('stands clear of the new trellis before planting from x=%s', (x) => {
    const { scene } = fakeScene()
    const player = fakePlayer(x, 2.5)
    const perform = vi.fn(() => true)
    const queue = new WorkQueue(scene, player, new CollisionGrid(7, 7), perform)
    queue.add({ u: 2, v: 2, action: ACTION.plantTree, seedId: ORCHARD[0].sapling })
    queue.update(WORK_IMPACT_MS[ACTION.plantTree]!)
    expect(player.walkPath).toHaveBeenCalledWith([vec2(3.5, 2.5)])
    expect(perform).not.toHaveBeenCalled()
    player.position.x = 3.5
    queue.update(1)
    queue.update(WORK_IMPACT_MS[ACTION.plantTree]!)
    expect(perform).toHaveBeenCalledTimes(1)
  })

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

  it('swells every done mark from its own size to the same one, however many cells were done before it', () => {
    const { scene, tweenAdd } = fakeScene()
    const queue = new WorkQueue(scene, fakePlayer(2.5, 2.5), new CollisionGrid(6, 6), () => true)
    for (let i = 0; i < WORK_MARK_DONE_POOL * 3; i++) {
      queue.add({ u: 2, v: 2, action: ACTION.water })
      queue.update(WORK_IMPACT_MS.water!)
      queue.update(WORK_DURATION_MS)
      const { targets, scale } = tweenAdd.mock.lastCall![0]
      const mark = targets as ReturnType<typeof fakeImage>
      expect([mark.scaleX, scale]).toEqual([1, WORK_MARK_DONE.scale])
      mark.setScale(scale!)
    }
    expect(tweenAdd).toHaveBeenCalledTimes(WORK_MARK_DONE_POOL * 3)
  })

  it('pauses work while disconnected, keeps marks pulsing, and resumes nearest cell first', () => {
    const { scene } = fakeScene()
    const player = fakePlayer(2.5, 2.5)
    const landed: WorkJob[] = []
    const queue = new WorkQueue(scene, player, new CollisionGrid(10, 10), (job) => {
      landed.push(job)
      return true
    })

    queue.add({ u: 2, v: 2, action: ACTION.till })
    queue.add({ u: 5, v: 5, action: ACTION.till })

    // Start working the nearest cell, then pause before impact.
    queue.update(WORK_IMPACT_MS.till! - 10, false)
    expect(landed).toEqual([])
    expect(player.startWork).toHaveBeenCalledTimes(1)

    // Pausing ends the work pose and prevents the blow from landing even after more time passes.
    queue.update(WORK_IMPACT_MS.till! * 2, true)
    expect(player.endWork).toHaveBeenCalledTimes(1)
    expect(landed).toEqual([])
    expect(queue.pending).toHaveLength(2)

    // Resuming continues with the nearest marked cell first.
    queue.update(WORK_IMPACT_MS.till!, false)
    expect(landed).toEqual([{ u: 2, v: 2, action: ACTION.till }])
  })

  it('works only the marks whose turn it is, however near the others are', () => {
    const { scene } = fakeScene()
    const landed: WorkJob[] = []
    const queue = new WorkQueue(scene, fakePlayer(2.5, 2.5), new CollisionGrid(10, 10), (job) => {
      landed.push(job)
      return true
    })
    const beside: WorkJob = { u: 2, v: 2, action: ACTION.till, chore: 1 }
    queue.add(beside)
    // Something else is his to do now (a rock): the marks wait.
    queue.update(WORK_IMPACT_MS.till! * 2)
    expect(landed).toEqual([])
    queue.turn = 1
    queue.update(WORK_IMPACT_MS.till!)
    expect(landed).toEqual([beside])
  })

  it('drops one chore, out of the swing he was in, and leaves the marks of the others', () => {
    const { scene } = fakeScene()
    const player = fakePlayer(2.5, 2.5)
    const queue = new WorkQueue(scene, player, new CollisionGrid(10, 10), () => true)
    const later: WorkJob = { u: 5, v: 5, action: ACTION.till, chore: 2 }
    for (const v of [2, 3]) queue.add({ u: 2, v, action: ACTION.till, chore: 1 })
    queue.add(later)
    queue.turn = 1
    queue.update(WORK_IMPACT_MS.till! / 2)
    expect(queue.isWorking).toBe(true)

    queue.drop(1)
    expect(player.endWork).toHaveBeenCalledTimes(1)
    expect(queue.isWorking).toBe(false)
    expect(queue.pending).toEqual([later])
  })

  it('draws the marks over the crowns, but the one he comes to under him, to the last of its swell', () => {
    const { scene, shown } = fakeScene()
    const player = fakePlayer(9.5, 9.5)
    const queue = new WorkQueue(scene, player, new CollisionGrid(12, 12), () => true, DEPTH.forestMarks)
    queue.add({ u: 2, v: 2, action: ACTION.plantTree })
    queue.add({ u: 8, v: 1, action: ACTION.plantTree })
    expect(shown().map(({ depth }) => depth)).toEqual([DEPTH.forestMarks, DEPTH.forestMarks])

    Object.assign(player.position, vec2(3, 3))
    Object.assign(player.sprite, tileToWorld(3, 3, vec2()))
    queue.update(WORK_IMPACT_MS[ACTION.plantTree]!)
    expect(shown().map(({ depth }) => depth)).toEqual([DEPTH.groundMarkers, DEPTH.forestMarks, DEPTH.groundMarkers])
  })

  it('pauses walking to a queued cell without dropping it and resumes when unpaused', () => {
    const { scene } = fakeScene()
    const player = fakePlayer(0.5, 0.5)
    const queue = new WorkQueue(scene, player, new CollisionGrid(10, 10), () => true)

    queue.add({ u: 4, v: 4, action: ACTION.till })
    queue.update(16, false)
    expect(player.walkPath).toHaveBeenCalledTimes(1)

    queue.update(16, true)
    expect(player.stopPath).toHaveBeenCalledTimes(1)
    expect(queue.pending).toHaveLength(1)

    queue.update(16, false)
    expect(player.walkPath).toHaveBeenCalledTimes(2)
  })
})
