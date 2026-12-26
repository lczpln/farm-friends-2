import { vec2 } from '@ff2/shared'
import { beforeEach, describe, expect, it } from 'vitest'
import { SOUND } from '../constants/audio'
import { ACTION } from '../constants/interaction'
import { ChoreList, type ChoreWork } from './ChoreList'
import { ChoreTaps, type ChoreTapParts } from './ChoreTaps'
import { pieceKey } from './Errand'

const TREE = 1
const ROCK = 2
const breakRock: ChoreWork = { kind: 'wild', pieceId: ROCK, action: ACTION.mine, stage: 'rock' }

/** The farm as far as taps on the queue go: the queue's list, the open bubbles, and what is heard. */
class FakeFarm {
  readonly list = new ChoreList()
  readonly heard: string[] = []
  /** The chore the open bubbles are about. */
  selectedChore: number | undefined

  readonly taps = new ChoreTaps({
    chores: {
      find: (id: number | undefined) => this.list.find(id),
      onPiece: (pieceId: number) => this.list.on(pieceKey(pieceId)),
      drop: (id: number) => this.list.remove(this.list.find(id)!),
    },
    pins: { tipOf: () => undefined },
    bubbles: this,
    audio: { play: (sound: string) => this.heard.push(sound) },
  } as unknown as ChoreTapParts)

  /** The bubbles close. */
  close() {
    this.selectedChore = undefined
  }

  /** What the bubbles of a tapped rock or tree offer. */
  offered(pieceId: number) {
    const actions = [ACTION.walk, ACTION.mine]
    return this.taps.offered({ target: `piece:${pieceId}`, anchor: vec2(0, 0), tile: vec2(0, 0), actions, pieceId })
  }
}

let farm: FakeFarm
beforeEach(() => {
  farm = new FakeFarm()
})

describe('ChoreTaps', () => {
  it('offers to go there or take it out on what he was told to do, waiting or under way, and leaves the rest alone', () => {
    const rock = farm.list.add(breakRock)!
    for (const started of [false, true]) {
      rock.started = started
      expect(farm.offered(ROCK)).toMatchObject({ actions: [ACTION.walk, ACTION.dropChore], choreId: rock.id })
    }
    expect(farm.offered(TREE)).toBeUndefined()

    farm.taps.drop(rock.id)
    expect(farm.heard).toEqual([SOUND.close])
    expect(farm.offered(ROCK)).toBeUndefined()
  })

  it('closes the bubbles of a thing that is done', () => {
    farm.selectedChore = farm.list.add(breakRock)!.id
    farm.taps.update()
    expect(farm.selectedChore).toBeDefined()
    farm.list.clear()
    farm.taps.update()
    expect(farm.selectedChore).toBeUndefined()
  })
})
