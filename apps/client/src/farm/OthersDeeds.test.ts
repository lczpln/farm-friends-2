import { CELL_DEED, DEED, FARM_MSG, THING_DEED, WILD_DEED, vec2, type DeedNotice } from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type Phaser from 'phaser'
import { DEED_LOOK, OTHERS_AT_WORK } from '../constants/deeds'
import type { RemoteFigure } from '../net/RemoteFarmers'
import { OthersDeeds } from './OthersDeeds'

const playAtPoint = vi.fn()
const playAcross = vi.fn()
const throwOnto = vi.fn()
const throwOn = vi.fn()
vi.mock('phaser', () => ({ default: { Scenes: { Events: { SHUTDOWN: 'shutdown' } } } }))
vi.mock('./WorkEffects', () => ({
  WorkEffects: class {
    playAtPoint = playAtPoint
    playAcross = playAcross
    throwOnto = throwOnto
    holdIn = () => {}
  },
}))
vi.mock('./PowderThrow', () => ({
  PowderThrow: class {
    throwOn = throwOn
  },
}))

const TREE_ID = 7
const BLOW = { action: DEED.chop, at: vec2(10, 10), pieceId: TREE_ID, isLast: false }
const LAST_BLOW = { ...BLOW, isLast: true }
const { impactMs } = DEED_LOOK[DEED.chop].swing!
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
  const figure = {
    swing: vi.fn(),
    holdPose: vi.fn(),
    fallBehind: vi.fn(),
    pointOf: () => vec2(0, 0),
    sprite: { depth: 0 },
    ground: vec2(11, 10),
    foot: vec2(0, 0),
    axeEdge: vec2(300, 200),
  }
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
    expect(lands).toHaveBeenCalledOnce()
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

  it.each([
    ...Object.values(WILD_DEED).map((action) => ({ ...BLOW, action })),
    ...Object.values(CELL_DEED).map((action) => ({ action, at: BLOW.at, cells: [{ u: 10, v: 10 }] })),
    ...Object.values(THING_DEED).map((action) => ({ action, at: BLOW.at, pieceId: TREE_ID })),
  ])('shows $action on a map that says nothing about it', (deed) => {
    tell({ ...deed, sessionId: 'seat' })
    const { swing, effect, sound } = DEED_LOOK[deed.action]
    vi.advanceTimersByTime(nameLeadMs)
    if (swing) expect(figure.swing).toHaveBeenCalledWith(swing.cycle, BLOW.at, swing.durationMs)
    vi.advanceTimersByTime(swing?.impactMs ?? 0)
    const effects = playAtPoint.mock.calls.length + playAcross.mock.calls.length + throwOnto.mock.calls.length
    expect(effects).toBe(effect ? 1 : 0)
    if (sound) expect(play).toHaveBeenCalledWith(sound, undefined, expect.any(Number))
  })

  it('holds each cell of an area until the tool lands, then lets the map show what it did there', () => {
    const cells = [
      { u: 10, v: 10 },
      { u: 11, v: 10 },
    ]
    const changes = vi.fn(() => expect(deeds.holdsCell(cells[1]!)).toBe(false))
    deeds.changes(DEED.till, changes)
    tell({ action: DEED.till, at: BLOW.at, cells, sessionId: 'seat' })
    expect(cells.every((cell) => deeds.holdsCell(cell))).toBe(true)
    const { swing } = DEED_LOOK[DEED.till]
    vi.advanceTimersByTime(nameLeadMs + swing!.impactMs)
    expect(changes).toHaveBeenCalledOnce()
    expect(playAcross).toHaveBeenCalledOnce()
  })

  it('shows a long work from its start and what it does once it is done, with one swing', () => {
    const { swing } = DEED_LOOK[DEED.milk]
    const milking = { action: DEED.milk, at: BLOW.at, pieceId: TREE_ID, sessionId: 'seat' } as const
    const changes = vi.fn()
    deeds.changes(DEED.milk, changes)
    tell({ ...milking, isBeginning: true })
    vi.advanceTimersByTime(swing!.impactMs)
    expect(figure.swing).toHaveBeenCalledOnce()
    expect(deeds.holds(TREE_ID)).toBe(false)
    tell(milking)
    expect(deeds.holds(TREE_ID)).toBe(true)
    vi.advanceTimersByTime(nameLeadMs)
    expect(changes).toHaveBeenCalledOnce()
    expect(figure.swing).toHaveBeenCalledOnce()
  })

  it('lets the hands be heard before the powder leaves them', () => {
    const { swing, sound, soundBefore } = DEED_LOOK[CELL_DEED.wishLuck]
    tell({ sessionId: 'seat', action: CELL_DEED.wishLuck, at: vec2(10, 10), cells: [{ u: 10, v: 10 }] })
    const heard = () => play.mock.calls.map(([id]) => id as string)
    vi.advanceTimersByTime(nameLeadMs + swing!.impactMs - soundBefore!.leadMs)
    expect(heard()).toEqual([soundBefore!.sound])
    vi.advanceTimersByTime(soundBefore!.leadMs)
    expect(heard()).toEqual([soundBefore!.sound, sound])
  })

  it('leaves whoever rings a crystal from afar walking on', () => {
    tell({ action: DEED.ringCrystal, at: BLOW.at, pieceId: TREE_ID, sessionId: 'seat' })
    vi.advanceTimersByTime(nameLeadMs)
    expect(play).toHaveBeenCalledOnce()
    expect(figure.fallBehind).not.toHaveBeenCalled()
  })

  it('keeps whoever swings where they did it, as they are told of it only when it is done', () => {
    deeds.play('seat', BLOW, vi.fn())
    const [lagMs, forMs] = figure.fallBehind.mock.calls[0]!
    expect(lagMs).toBe(nameLeadMs + impactMs)
    expect(forMs).toBeGreaterThan(lagMs)
  })
})
