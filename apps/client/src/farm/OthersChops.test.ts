import { vec2, type WildSpot } from '@ff2/shared'
import type Phaser from 'phaser'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ACTION } from '../constants/interaction'
import { WILD_SWING } from '../constants/wilds'
import type { RemoteFarmers } from '../net/RemoteFarmers'
import { OthersChops } from './OthersChops'

const TREE: WildSpot = { id: 7, frame: 'arvore_nova', position: vec2(10, 10), u: 10, v: 10 }
const { impactMs } = WILD_SWING[ACTION.chop]

/** A scene whose clock is the test's. */
function sceneOf(): Phaser.Scene {
  const delayedCall = (ms: number, run: () => void) => {
    const timer = setTimeout(run, ms)
    return { remove: () => clearTimeout(timer) }
  }
  return { time: { delayedCall } } as unknown as Phaser.Scene
}

describe("another player's blow", () => {
  const swing = vi.fn()
  const figure = { swing, holdPose: vi.fn(), ground: vec2(11, 10), axeEdge: vec2(300, 200) }
  const farmers = { figureOf: () => figure } as unknown as RemoteFarmers
  let chops: OthersChops

  beforeEach(() => {
    vi.useFakeTimers()
    swing.mockClear()
    chops = new OthersChops(sceneOf(), farmers, () => vec2(10, 12))
    return () => vi.useRealTimers()
  })

  it('swings at once and shows on the tree only as the axe gets there', () => {
    const lands = vi.fn()
    chops.struck('seat', TREE, true, lands)
    expect(swing).toHaveBeenCalledOnce()
    expect(chops.holds(TREE.id)).toBe(true)
    vi.advanceTimersByTime(impactMs - 1)
    expect(lands).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(lands).toHaveBeenCalledWith(expect.objectContaining({ edge: figure.axeEdge, knocks: true, isOwn: false }))
    expect(chops.holds(TREE.id)).toBe(false)
  })

  it('holds the tree until the last of two blows, and strikes nothing once this player felled it', () => {
    const lands = vi.fn()
    chops.struck('seat', TREE, false, lands)
    vi.advanceTimersByTime(impactMs / 2)
    chops.struck('other', TREE, false, lands)
    vi.advanceTimersByTime(impactMs / 2)
    expect(chops.holds(TREE.id)).toBe(true)
    chops.drop(TREE.id)
    expect(chops.holds(TREE.id)).toBe(false)
    vi.advanceTimersByTime(impactMs)
    expect(lands).toHaveBeenCalledOnce()
  })
})
