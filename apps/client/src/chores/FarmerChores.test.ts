import { FARM_REFUSAL, MAX_WAITING_CHORES, vec2, type UsePlace, type Vec2 } from '@ff2/shared'
import { beforeEach, describe, expect, it } from 'vitest'
import { CHORE_PIN_FEEL } from '../constants/chores'
import { ACTION, WORK_STAND_TILES, type ActionId } from '../constants/interaction'
import type { FeedbackName } from '../state/GameFeedback'
import type { WorkJob } from '../work/WorkQueue'
import type { ChoreNumber, ChoreWork } from './ChoreList'
import { pieceKey, type Errand } from './Errand'
import { FarmerChores, type ChoreClearing, type ChorePlots, type ClearingRefusal } from './FarmerChores'

const WELL = 90
const NO_WAY = 99

/** What a test calls a thing: a rock's or a tree's id, or what names an errand. */
function nameOf(work: ChoreWork): number | string {
  if (work.kind === 'plots') return 'plots'
  return work.kind === 'wild' ? work.pieceId : work.errand.key
}

/** The farm as far as the queue drives it: each body of work is told to go, then finishes when the test says so. */
class FakeFarm implements ChoreClearing, ChorePlots {
  readonly log: string[] = []
  energyLeft = 100
  readonly refusals = new Map<number, ClearingRefusal>()
  readonly energyOf = new Map<number, number>()
  /** What is not a rock (any more), by piece: null once it is gone. */
  readonly stages = new Map<number, string | null>()
  /** Rocks everybody's blows add up on. */
  readonly shared = new Set<number>()

  // Clearing.
  private clearingPiece: number | undefined
  isSwinging = false
  get isBusy() {
    return this.clearingPiece !== undefined
  }
  stageOf(pieceId: number) {
    const stage = this.stages.get(pieceId)
    return stage === undefined ? 'rock' : stage
  }
  order(pieceId: number) {
    this.log.push(`clear ${pieceId}`)
    if (pieceId === NO_WAY) return false
    this.clearingPiece = pieceId
    return true
  }
  stop() {
    if (this.isBusy) this.log.push('stop')
    this.felled()
  }
  quote(pieceId: number) {
    return {
      refusal: this.refusals.get(pieceId) ?? null,
      energy: this.energyOf.get(pieceId) ?? 1,
      isShared: this.shared.has(pieceId),
    }
  }
  refuse(pieceId: number, refusal: ClearingRefusal) {
    this.log.push(`no ${pieceId}: ${refusal}`)
    if (refusal === FARM_REFUSAL.bagFull) this.say('bagFull')
    if (refusal === FARM_REFUSAL.noEnergy) this.say('noEnergy')
  }
  /** The thing he is on is down. */
  felled() {
    this.clearingPiece = undefined
    this.isSwinging = false
  }

  // Plots.
  isWorking = false
  turn: number | undefined
  jobs: WorkJob[] = []
  takes(job: WorkJob) {
    return !this.jobs.some(({ u, v }) => u === job.u && v === job.v)
  }
  add(job: WorkJob) {
    this.jobs.push(job)
    return true
  }
  has(chore: number) {
    return this.jobs.some((job) => job.chore === chore)
  }
  drop(chore: number) {
    this.jobs = this.jobs.filter((job) => job.chore !== chore)
  }
  clear() {
    this.jobs = []
  }
  /** The plots he works now, all done. */
  worked() {
    this.drop(this.turn!)
  }

  // The rest of what the queue uses.
  arrive: (() => void) | undefined
  walkLeft = 0
  shown: readonly ChoreNumber[] = []
  /** What was tapped each time the numbers said no. */
  readonly full: (number | string | undefined)[] = []
  private readonly listeners = new Map<FeedbackName, () => void>()
  say(name: FeedbackName) {
    this.listeners.get(name)?.()
  }

  /** His horse: he rides up to a place until the test says he is off it there. */
  readonly horse = {
    isRiding: false,
    isComing: false,
    goTo: (place: Vec2 | UsePlace) => {
      const { x, y } = 'position' in place ? place.position : place
      this.log.push(`ride to ${x},${y}`)
      this.horse.isComing = true
    },
  }
  gotOff() {
    this.horse.isRiding = this.horse.isComing = false
  }

  readonly chores = new FarmerChores({
    clearing: this,
    plots: this,
    numbers: {
      show: (numbers) => (this.shown = numbers),
      refuse: (tapped) => this.full.push(tapped && nameOf(tapped)),
    },
    feedback: { on: (name, listener) => void this.listeners.set(name, listener as () => void) },
    walkBeside: (_place, use, viewFollows) => {
      this.log.push(`walk to use${viewFollows ? ', view too' : ''}`)
      this.arrive = () => {
        this.arrive = undefined
        use()
      }
      return true
    },
    isOnErrand: () => this.arrive !== undefined,
    walkLeft: () => this.walkLeft,
    halt: () => (this.arrive = undefined),
    energy: () => this.energyLeft,
    markedEnergy: () => this.jobs.length,
    ride: this.horse,
    placeOf: (pieceId) => vec2(pieceId, pieceId),
  })

  /** One frame after what he was on moved on. */
  frame() {
    this.chores.update()
  }
  /** The numbers on show: `1:rock 2`. */
  get numbers() {
    return this.shown.map(({ chore, number }) => `${number}:${nameOf(chore.work)}`)
  }
}

const till = (u: number): WorkJob => ({ u, v: 0, action: ACTION.till })
const plantTree = (u: number): WorkJob => ({ u, v: 0, action: ACTION.plantTree })

const errand = (key: string, use: () => void, more: Partial<Errand> = {}): Errand => ({
  key,
  place: { position: vec2(3, 3) },
  use,
  picture: () => undefined,
  tapped: () => undefined,
  ...more,
})
const theWell = (farm: FakeFarm) => errand(pieceKey(WELL), () => farm.log.push('draw water'))

/** A friend's plants: taking one goes on until the test ends it, and each stands until the test says it is gone. */
class FakeLoot {
  readonly gone = new Set<string>()
  private taking: string | undefined
  constructor(private readonly farm: FakeFarm) {}
  plant(key: string): Errand {
    const take = () => {
      this.farm.log.push(`take ${key}`)
      this.taking = key
    }
    return errand(key, take, {
      leavesView: true,
      stands: () => !this.gone.has(key),
      isGoingOn: () => this.taking === key,
      letGo: () => this.farm.log.push(`let go of ${key}`),
    })
  }
  /** Taken, or broken off. */
  end() {
    this.taking = undefined
  }
}

describe('FarmerChores', () => {
  let farm: FakeFarm
  let chores: FarmerChores
  const wild = (pieceId: number, action: ActionId = ACTION.mine) =>
    chores.addWild(pieceId, action as typeof ACTION.mine)

  beforeEach(() => {
    farm = new FakeFarm()
    chores = farm.chores
  })

  it('goes at once when he has nothing to do, then through what he was told, in that order', () => {
    expect(wild(1, ACTION.chop)).toBe(true)
    expect(farm.log).toEqual(['clear 1'])
    expect(farm.numbers).toEqual([])
    wild(2)
    wild(3, ACTION.gather)
    farm.frame()
    expect(farm.log).toEqual(['clear 1'])
    expect(farm.numbers).toEqual(['1:1', '2:2', '3:3'])

    farm.isSwinging = true
    farm.frame()
    expect(farm.numbers).toEqual(['1:2', '2:3'])

    farm.felled()
    farm.frame()
    expect(farm.log).toEqual(['clear 1', 'clear 2'])
    farm.felled()
    farm.frame()
    expect(farm.numbers).toEqual(['1:3'])
    farm.felled()
    farm.frame()
    expect(farm.log).toEqual(['clear 1', 'clear 2', 'clear 3'])
    expect(chores.isBusy).toBe(false)
    expect(farm.numbers).toEqual([])
  })

  it('folds the number one step before he gets there, so it never hides his face', () => {
    const step = CHORE_PIN_FEEL.foldsAheadTiles
    wild(1)
    chores.addPlot(till(0))
    chores.addErrand(theWell(farm))
    const comesTo = (left: number) => {
      farm.walkLeft = left
      farm.frame()
    }
    comesTo(step + 0.1)
    expect(farm.numbers).toEqual(['1:1', '2:plots', `3:${pieceKey(WELL)}`])
    comesTo(step)
    expect(farm.numbers).toEqual(['1:plots', `2:${pieceKey(WELL)}`])

    farm.felled()
    // The way to a plot leads to its middle: he stops at its edge.
    comesTo(step + WORK_STAND_TILES + 0.1)
    expect(farm.numbers).toEqual(['1:plots', `2:${pieceKey(WELL)}`])
    comesTo(step + WORK_STAND_TILES)
    expect(farm.numbers).toEqual([`1:${pieceKey(WELL)}`])

    farm.worked()
    comesTo(step + 0.1)
    comesTo(step)
    expect(farm.numbers).toEqual([])
    // Still on his way: the well is not used from afar.
    expect(chores.isBusy).toBe(true)
    expect(farm.log.at(-1)).toBe('walk to use')
  })

  it('keeps plots painted in a row as one, and plots painted after something else as another', () => {
    chores.addPlot(till(0))
    chores.addPlot(till(1))
    wild(5)
    chores.addPlot(till(2))
    chores.addPlot(till(3))
    expect(chores.all.map(({ work }) => work.kind)).toEqual(['plots', 'wild', 'plots'])
    const [first, , last] = chores.all
    expect(farm.jobs.map((job) => job.chore)).toEqual([first!.id, first!.id, last!.id, last!.id])

    expect(farm.turn).toBe(first!.id)
    farm.worked()
    farm.frame()
    // The rock comes first: nobody works the other plots meanwhile (the farm left half broken rocks behind).
    expect(farm.log).toEqual(['clear 5'])
    expect(farm.turn).toBe(first!.id)
    farm.felled()
    farm.frame()
    expect(farm.turn).toBe(last!.id)
  })

  it('gives each tree seed its own number and turn, in the order they were told, however near the next one is', () => {
    chores.addPlot(till(0))
    chores.addPlot(plantTree(9))
    chores.addPlot(plantTree(2))
    chores.addPlot(till(1))
    chores.addPlot(till(2))
    expect(chores.all.map(({ work }) => work.kind === 'plots' && work.cell.u)).toEqual([0, 9, 2, 1])
    expect(farm.numbers).toHaveLength(4)
    const [, far, near] = chores.all
    farm.worked()
    farm.frame()
    expect(farm.turn).toBe(far!.id)
    farm.worked()
    farm.frame()
    expect(farm.turn).toBe(near!.id)
  })

  it('leaves the queue alone when a plot is already marked', () => {
    wild(5)
    chores.addPlot(till(0))
    wild(6)
    expect(chores.addPlot(till(0))).toBe(false)
    expect(chores.all).toHaveLength(3)
  })

  it('uses the well in its turn, and only then goes on', () => {
    wild(1)
    chores.addErrand(theWell(farm))
    chores.addPlot(till(0))
    farm.felled()
    farm.frame()
    // The player is looking at what they tap: the view does not run after him.
    expect(farm.log).toEqual(['clear 1', 'walk to use'])
    farm.frame()
    expect(farm.turn).toBeUndefined()

    farm.arrive!()
    farm.frame()
    expect(farm.log.at(-1)).toBe('draw water')
    expect(farm.turn).toBe(chores.all[0]!.id)
  })

  it('goes to the well at once, the view with him, when he has nothing to do', () => {
    chores.addErrand(theWell(farm))
    expect(farm.log).toEqual(['walk to use, view too'])
  })

  it('refuses at once what he cannot do after everything else, and gives it no number', () => {
    farm.energyLeft = 10
    farm.energyOf.set(1, 5).set(2, 3).set(3, 4)
    wild(1)
    wild(2)
    expect(wild(3)).toBe(false)
    expect(farm.log.at(-1)).toBe('no 3: no-energy')

    farm.refusals.set(4, FARM_REFUSAL.toolTooWeak)
    expect(wild(4)).toBe(false)
    expect(farm.log.at(-1)).toBe('no 4: tool-too-weak')
    expect(farm.numbers).toEqual(['1:1', '2:2'])
  })

  it('keeps energy for the plots and the things that wait, whichever came first', () => {
    farm.energyLeft = 4
    farm.energyOf.set(1, 2).set(2, 2)
    wild(1)
    chores.addPlot(till(0))
    expect(chores.canPay(1)).toBe(true)
    expect(chores.canPay(2)).toBe(false)
    expect(wild(2)).toBe(false)
  })

  it('takes a rock everybody strikes even when his energy does not bring it down, and counts all of it for the rest', () => {
    farm.energyLeft = 10
    farm.energyOf.set(1, 4).set(2, 10).set(3, 1)
    farm.shared.add(2)
    wild(1)
    expect(wild(2)).toBe(true)
    expect(wild(3)).toBe(false)
    expect(farm.numbers).toEqual(['1:1', '2:2'])
  })

  it('sends him to the first thing whatever comes of it, but not for a full Bolsa', () => {
    farm.refusals.set(1, FARM_REFUSAL.toolTooWeak).set(2, FARM_REFUSAL.bagFull)
    wild(1)
    expect(farm.log).toEqual(['clear 1'])
    chores.clear()
    wild(2)
    expect(farm.log.at(-1)).toBe('no 2: bag-full')
    expect(chores.isBusy).toBe(false)
  })

  it('says why not before the player is asked twice, counting what waits already', () => {
    farm.refusals.set(1, FARM_REFUSAL.bagFull)
    farm.energyLeft = 5
    farm.energyOf.set(2, 6)
    expect(chores.refuses(1)).toBe(true)
    expect(chores.refuses(2)).toBe(false)
    wild(3)
    expect(chores.refuses(2)).toBe(true)
    expect(farm.log).toEqual(['no 1: bag-full', 'clear 3', 'no 2: no-energy'])
  })

  it('says once that the Bolsa is full for all he passes over at once, and again when it stops him later', () => {
    for (const rock of [1, 2, 3, 4, 5]) wild(rock)
    for (const rock of [2, 3, 5]) farm.refusals.set(rock, FARM_REFUSAL.bagFull)
    farm.felled()
    farm.frame()
    expect(farm.log).toEqual(['clear 1', 'no 2: bag-full', 'clear 4'])
    farm.felled()
    farm.frame()
    expect(farm.log).toEqual(['clear 1', 'no 2: bag-full', 'clear 4', 'no 5: bag-full'])
    expect(chores.isBusy).toBe(false)
  })

  it('does not say again what the work he was on just stopped for, but does when it was said a while ago', () => {
    for (const rock of [1, 2]) wild(rock)
    farm.refusals.set(2, FARM_REFUSAL.noEnergy)
    farm.felled()
    farm.say('noEnergy')
    farm.frame()
    expect(farm.log).toEqual(['clear 1'])

    farm.refusals.clear()
    for (const rock of [3, 4]) wild(rock)
    farm.refusals.set(4, FARM_REFUSAL.noEnergy)
    farm.say('noEnergy')
    farm.frame()
    farm.felled()
    farm.frame()
    expect(farm.log).toEqual(['clear 1', 'clear 3', 'no 4: no-energy'])
  })

  it('passes over in silence what he cannot get to', () => {
    wild(1)
    wild(NO_WAY)
    wild(4)
    farm.felled()
    farm.frame()
    expect(farm.log).toEqual(['clear 1', `clear ${NO_WAY}`, 'clear 4'])
  })

  it('forgets at once what somebody else cleared: a rock that is gone, a tree that is a stump', () => {
    const TREE = 3
    farm.stages.set(TREE, 'tree')
    for (const piece of [1, 2, TREE, 4]) wild(piece)
    farm.stages.set(2, null).set(TREE, 'stump')
    farm.frame()
    expect(farm.numbers).toEqual(['1:1', '2:4'])
    // He stays at what he is on, and the stump can be told again.
    expect(farm.log).toEqual(['clear 1'])
    expect(wild(TREE, ACTION.chop)).toBe(true)
    expect(wild(2)).toBe(false)
  })

  it('takes one out: a waiting one is forgotten, the one he is on is left for the next', () => {
    wild(1)
    wild(2)
    wild(3)
    chores.drop(chores.onPiece(2)!.id)
    expect(farm.log).toEqual(['clear 1'])
    expect(farm.numbers).toEqual(['1:1', '2:3'])

    chores.drop(chores.onPiece(1)!.id)
    expect(farm.log).toEqual(['clear 1', 'stop', 'clear 3'])
  })

  it('goes on to the next when something else calls the walk to the well off', () => {
    chores.addErrand(theWell(farm))
    wild(1)
    farm.arrive = undefined
    farm.frame()
    expect(farm.log).toEqual(['walk to use, view too', 'clear 1'])
  })

  it('forgets the well when it is taken out on the way there', () => {
    chores.addErrand(theWell(farm))
    chores.drop(chores.onPiece(WELL)!.id)
    expect(farm.arrive).toBeUndefined()
    expect(chores.isBusy).toBe(false)
  })

  it('stays at an errand that takes its time, its number gone, and only then goes on', () => {
    const loot = new FakeLoot(farm)
    chores.addErrand(loot.plant('radish'))
    chores.addErrand(loot.plant('corn'))
    // The player is choosing what to take: the view does not run after him, even to the first one.
    expect(farm.log).toEqual(['walk to use'])
    expect(farm.numbers).toEqual(['1:radish', '2:corn'])

    farm.arrive!()
    farm.frame()
    farm.frame()
    expect(farm.log).toEqual(['walk to use', 'take radish'])
    expect(farm.numbers).toEqual(['1:corn'])

    const { shown } = farm
    loot.end()
    farm.frame()
    expect(farm.log).toEqual(['walk to use', 'take radish', 'walk to use'])
    expect(chores.all).toHaveLength(1)
    // Nothing new for the numbers: the corn's stands as it stood, off the mask.
    expect(farm.shown).toBe(shown)
  })

  it('breaks off what goes on when it is taken out, and waits for its end before the next', () => {
    const loot = new FakeLoot(farm)
    chores.addErrand(loot.plant('radish'))
    chores.addErrand(loot.plant('corn'))
    farm.arrive!()
    farm.frame()
    chores.drop(chores.onErrand('radish')!.id)
    farm.frame()
    expect(farm.log).toEqual(['walk to use', 'take radish', 'let go of radish'])

    loot.end()
    farm.frame()
    expect(farm.log.at(-1)).toBe('walk to use')
    expect(chores.onErrand('radish')).toBeUndefined()
  })

  it('forgets at once an errand somebody else was faster to, and does not ask for the same one twice', () => {
    const loot = new FakeLoot(farm)
    wild(1)
    for (const key of ['radish', 'corn']) chores.addErrand(loot.plant(key))
    expect(chores.addErrand(loot.plant('corn'))).toBe(false)
    loot.gone.add('radish')
    farm.frame()
    expect(farm.numbers).toEqual(['1:1', '2:corn'])
  })

  it('takes a whole stroke of plots out', () => {
    wild(1)
    chores.addPlot(till(0))
    chores.addPlot(till(1))
    chores.drop(chores.all[1]!.id)
    expect(farm.jobs).toEqual([])
    expect(chores.all).toHaveLength(1)
  })

  it('says no with the numbers, and with what was tapped, when one more does not fit', () => {
    for (let i = 0; i < MAX_WAITING_CHORES; i++) wild(i)
    expect(chores.takesPlot(ACTION.till)).toBe(false)
    expect(wild(50)).toBe(false)
    expect(chores.addErrand(theWell(farm))).toBe(false)
    expect(chores.addPlot(till(0))).toBe(false)
    expect(farm.jobs).toEqual([])
    // The plots leave it to the gesture that paints them, which says it once.
    expect(farm.full).toEqual([50, pieceKey(WELL)])
  })

  it('still takes plots with the ones he was told last when nothing else fits', () => {
    for (let i = 1; i < MAX_WAITING_CHORES; i++) wild(i)
    expect(chores.addPlot(till(0))).toBe(true)
    expect(chores.takesPlot(ACTION.till)).toBe(true)
    expect(chores.addPlot(till(1))).toBe(true)
    // A tree's place joins no other: it is one more thing.
    expect(chores.addPlot(plantTree(5))).toBe(false)
    expect(chores.all).toHaveLength(MAX_WAITING_CHORES)
  })

  it('drops everything on a walk', () => {
    wild(1)
    chores.addPlot(till(0))
    chores.addErrand(theWell(farm))
    chores.clear()
    expect(chores.isBusy).toBe(false)
    expect(farm.isBusy).toBe(false)
    expect(farm.jobs).toEqual([])
    expect(farm.numbers).toEqual([])
  })

  it('leaves a plain walk alone when there is nothing to drop', () => {
    farm.arrive = () => farm.log.push('open the chest')
    chores.clear()
    expect(farm.arrive).toBeDefined()
  })

  describe('on horseback (#888)', () => {
    beforeEach(() => {
      farm.horse.isRiding = true
    })

    it('rides up to the first thing, gets off there and does it all on foot', () => {
      wild(4)
      chores.addPlot(till(7))
      farm.frame()
      expect(farm.log).toEqual(['ride to 4,4'])
      expect(farm.isBusy).toBe(false)
      farm.gotOff()
      farm.frame()
      expect(farm.log).toEqual(['ride to 4,4', 'clear 4'])
      farm.felled()
      farm.frame()
      expect(farm.turn).toBe(chores.all[0]!.id)
      expect(farm.log).toHaveLength(2)
    })

    it('turns to the next thing when the one he rides to is taken out, and stays on with nothing left', () => {
      wild(4)
      chores.addErrand(theWell(farm))
      chores.drop(chores.onPiece(4)!.id)
      expect(farm.log).toEqual(['ride to 4,4', 'ride to 3,3'])
      chores.drop(chores.onPiece(WELL)!.id)
      farm.horse.isComing = false
      farm.frame()
      expect(farm.log).toHaveLength(2)
      expect(chores.isBusy).toBe(false)
    })

    it('sets off again when something stopped him on the way', () => {
      chores.addPlot(till(7))
      farm.horse.isComing = false
      farm.frame()
      expect(farm.log).toEqual(['ride to 7.5,0.5', 'ride to 7.5,0.5'])
    })
  })
})
