import { FORAGE, forageFrame, vec2, WILD_FRAME, WILD_SHEETS } from '@ff2/shared'
import { beforeEach, describe, expect, it } from 'vitest'
import { ChoreList } from '../chores/ChoreList'
import { SOUND } from '../constants/audio'
import { ACTION, DOUBLE_TAP_MS, type ActionId } from '../constants/interaction'
import type { WildAction } from '../constants/wilds'
import { ChoreTaps, joinsWithOneTap, type ChoreTapParts } from './ChoreTaps'

const TREE = 1
const ROCK = 2
const TWIGS = 3
const ACTION_ON: Record<number, WildAction> = { [TREE]: ACTION.chop, [ROCK]: ACTION.mine, [TWIGS]: ACTION.gather }
const STAGE_OF: Record<number, string> = {
  [TREE]: WILD_FRAME.smallTree,
  [ROCK]: 'rocha_pequena',
  [TWIGS]: WILD_FRAME.twigs,
}

/** The farm as far as taps on the queue go: a finger, the queue's list, and what is heard. */
class FakeFarm {
  readonly list = new ChoreList()
  readonly heard: string[] = []
  now = 0
  /** The chore the open bubbles are about. */
  selectedChore: number | undefined

  readonly taps = new ChoreTaps({
    scene: { time: this },
    chores: {
      isBusy: true,
      find: (id: number | undefined) => this.list.find(id),
      onPiece: (pieceId: number) => this.list.onPiece(pieceId),
      addWild: (pieceId: number, action: WildAction) => this.list.add({ kind: 'wild', pieceId, action }) !== undefined,
      drop: (id: number) => this.list.remove(this.list.find(id)!),
    },
    pins: { tipOf: () => undefined },
    bubbles: this,
    audio: { play: (sound: string) => this.heard.push(sound), playInRow: (sound: string) => this.heard.push(sound) },
    walker: { stopFollowing: () => {} },
    stageOf: (pieceId: number) => STAGE_OF[pieceId] ?? null,
  } as unknown as ChoreTapParts)

  /** The bubbles close. */
  close() {
    this.selectedChore = undefined
  }

  /** Long enough for the next tap to be one of its own. */
  wait() {
    this.now += DOUBLE_TAP_MS + 1
  }

  /** Whether the queue took the tap (else the thing's bubbles open, as ever). */
  tap(pieceId: number) {
    return this.taps.tap(this.target(pieceId))
  }

  target(pieceId: number, actions: readonly ActionId[] = [ACTION.walk, ACTION_ON[pieceId]!]) {
    return { target: `piece:${pieceId}`, anchor: vec2(0, 0), tile: vec2(0, 0), actions, pieceId }
  }

  get waiting() {
    return this.list.all.map(({ work }) => (work.kind === 'plots' ? 'plots' : work.pieceId))
  }
}

let farm: FakeFarm
beforeEach(() => {
  farm = new FakeFarm()
})

describe('joinsWithOneTap', () => {
  it('is weeds, rocks and stumps; whatever leaves a stump and what is gathered by hand ask with their bubbles', () => {
    const joins = [...WILD_SHEETS.keys()].filter(joinsWithOneTap)
    expect(joins.sort()).toEqual(
      [WILD_FRAME.weeds, WILD_FRAME.stump, WILD_FRAME.stumpSapling, 'rocha_pequena', 'rocha_grande'].sort(),
    )
    for (const asks of [WILD_FRAME.twigs, forageFrame(Object.values(FORAGE)[0]!), WILD_FRAME.smallTree, null]) {
      expect(joinsWithOneTap(asks)).toBe(false)
    }
  })
})

describe('ChoreTaps', () => {
  it('puts a rock in the queue with one tap and takes it out with another, each with its sound', () => {
    expect(farm.tap(ROCK)).toBe(true)
    expect(farm.waiting).toEqual([ROCK])
    farm.wait()
    expect(farm.tap(ROCK)).toBe(true)
    expect(farm.waiting).toEqual([])
    expect(farm.heard).toEqual([SOUND.tap, SOUND.close])
  })

  it('reads a double tap as one: it does not take out what it just put in', () => {
    farm.tap(ROCK)
    farm.now += DOUBLE_TAP_MS / 2
    expect(farm.tap(ROCK)).toBe(true)
    expect(farm.waiting).toEqual([ROCK])
  })

  it('leaves trees and twigs to their bubbles, but takes them out with one tap once they wait', () => {
    for (const pieceId of [TREE, TWIGS]) {
      expect(farm.tap(pieceId)).toBe(false)
      farm.list.add({ kind: 'wild', pieceId, action: ACTION_ON[pieceId]! })
      farm.wait()
      expect(farm.tap(pieceId)).toBe(true)
      expect(farm.waiting).toEqual([])
    }
  })

  it('opens the bubbles of the thing he is on, to go there or to call him off it', () => {
    farm.tap(ROCK)
    farm.list.current!.started = true
    farm.wait()
    expect(farm.tap(ROCK)).toBe(false)
    expect(farm.taps.offered(farm.target(ROCK))).toMatchObject({
      actions: [ACTION.walk, ACTION.dropChore],
      choreId: farm.list.current!.id,
    })
    expect(farm.taps.offered(farm.target(TREE))).toBeUndefined()
  })

  it('closes the bubbles of a thing that is done', () => {
    farm.tap(ROCK)
    farm.selectedChore = farm.list.current!.id
    farm.taps.update()
    expect(farm.selectedChore).toBeDefined()
    farm.list.clear()
    farm.taps.update()
    expect(farm.selectedChore).toBeUndefined()
  })
})
