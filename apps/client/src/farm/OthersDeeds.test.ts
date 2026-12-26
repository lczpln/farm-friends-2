import { DEED, FARM_MSG, vec2, type DeedNotice } from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type Phaser from 'phaser'
import { DEED_LOOK, OTHERS_AT_WORK } from '../constants/deeds'
import type { RemoteFigure } from '../net/RemoteFarmers'
import { OthersDeeds } from './OthersDeeds'

const playAtPoint = vi.fn()
vi.mock('phaser', () => ({ default: { Scenes: { Events: { SHUTDOWN: 'shutdown' } } } }))
vi.mock('./WorkEffects', () => ({
  WorkEffects: class {
    playAtPoint = playAtPoint
  },
}))

const TREE_ID = 7
const BLOW = { action: DEED.chop, at: vec2(10, 10), pieceId: TREE_ID, isLast: false }
const LAST_BLOW = { ...BLOW, isLast: true }
const { impactMs } = DEED_LOOK[DEED.chop].swing
const { nameLeadMs, heard } = OTHERS_AT_WORK

/** A scene whose clock is the test's. */
function sceneOf(): Phaser.Scene {
  const delayedCall = (ms: number, run: () => void) => {
    const timer = setTimeout(run, ms)
    return { remove: () => clearTimeout(timer) }
  }
  const time = {
    delayedCall,
    get now() {
      return Date.now()
    },
  }
  return { time, events: { once: vi.fn() } } as unknown as Phaser.Scene
}

describe("another player's deed", () => {
  const figure = { swing: vi.fn(), holdPose: vi.fn(), ground: vec2(11, 10), foot: vec2(0, 0), axeEdge: vec2(300, 200) }
  const play = vi.fn()
  let tell: (deed: DeedNotice) => void
  let deeds: OthersDeeds

  beforeEach(() => {
    vi.useFakeTimers()
    vi.clearAllMocks()
    const room = {
      onMessage: (type: string, handler: typeof tell) => {
        if (type === FARM_MSG.deed) tell = handler
        return () => {}
      },
    } as unknown as Room
    deeds = new OthersDeeds(sceneOf(), room, () => figure as unknown as RemoteFigure, {
      audio: () => ({ play }) as never,
      ear: () => vec2(10, 12),
    })
    return () => vi.useRealTimers()
  })

  it('swings once their name is out of the way, and shows on the tree only as the axe gets there', () => {
    const lands = vi.fn()
    deeds.play('seat', LAST_BLOW, lands)
    expect(deeds.holds(TREE_ID)).toBe(true)
    const around = { boxes: [] as unknown[] }
    deeds.appendToNames(around as never)
    expect(around.boxes).toHaveLength(1)
    expect(figure.swing).not.toHaveBeenCalled()
    vi.advanceTimersByTime(nameLeadMs)
    expect(figure.swing).toHaveBeenCalledOnce()
    vi.advanceTimersByTime(impactMs - 1)
    expect(lands).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(lands).toHaveBeenCalledWith(LAST_BLOW, expect.objectContaining({ edge: figure.axeEdge, isOwn: false }))
    expect(deeds.holds(TREE_ID)).toBe(false)
  })

  it('holds the tree until the last of two blows, and strikes nothing once this player felled it', () => {
    const lands = vi.fn()
    deeds.play('seat', BLOW, lands)
    vi.advanceTimersByTime(impactMs / 2)
    deeds.play('other', BLOW, lands)
    vi.advanceTimersByTime(impactMs / 2 + nameLeadMs)
    expect(deeds.holds(TREE_ID)).toBe(true)
    deeds.drop(TREE_ID)
    expect(deeds.holds(TREE_ID)).toBe(false)
    vi.advanceTimersByTime(impactMs)
    expect(lands).toHaveBeenCalledOnce()
  })

  it('lets only a few of many blows at once be heard, and always the one that brings a thing down', () => {
    const lands = vi.fn()
    for (let i = 0; i <= heard.most; i++) deeds.play(`seat ${i}`, BLOW, lands)
    deeds.play('last', LAST_BLOW, lands)
    vi.advanceTimersByTime(nameLeadMs + impactMs)
    const loud = lands.mock.calls.map(([, blow]) => blow.loudness > 0)
    expect(loud).toEqual([...Array<boolean>(heard.most).fill(true), false, true])
  })

  it.each(Object.values(DEED))('shows %s on a map that says nothing about it', (action) => {
    tell({ ...BLOW, action, sessionId: 'seat' })
    const { swing, effect, sound } = DEED_LOOK[action]
    vi.advanceTimersByTime(nameLeadMs)
    expect(figure.swing).toHaveBeenCalledWith(swing.cycle, BLOW.at, swing.durationMs)
    vi.advanceTimersByTime(swing.impactMs)
    expect(playAtPoint).toHaveBeenCalledWith(effect, BLOW.at.x, BLOW.at.y)
    expect(play).toHaveBeenCalledWith(sound, undefined, expect.any(Number))
  })
})
