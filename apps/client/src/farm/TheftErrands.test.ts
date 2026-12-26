import {
  blockThefts,
  brazilDay,
  createPlayerDoc,
  defaultStarterLook,
  THEFT,
  THEFT_REFUSAL,
  vec2,
  type FarmRoomView,
  type PlayerDoc,
  type StealRequest,
  type Vec2,
} from '@ff2/shared'
import { beforeEach, describe, expect, it } from 'vitest'
import { FarmerChores, NO_PLOTS } from '../chores/FarmerChores'
import { ACTION } from '../constants/interaction'
import { THEFT_TEXT } from '../constants/theft'
import type { Interactable } from '../interaction/Interactable'
import { TheftErrands, type Loot, type TheftErrandParts } from './TheftErrands'

const NOW = Date.UTC(2026, 11, 25, 15)
const OWNER = 'bia'

function visitor(): PlayerDoc {
  const doc = createPlayerDoc({
    id: 'ana',
    look: defaultStarterLook('mulher'),
    farm: { name: 'ana', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: NOW,
  })
  doc.progress.level = THEFT.minLevel
  doc.steal.visit = { ownerId: OWNER, farm: 'Sítio da Bia', x: 5, y: 5, caught: false, thefts: 0 }
  return doc
}

/** A visitor on a friend's farm as far as taking things goes: the way there, what the room answers, what they are told. */
class FakeVisit {
  readonly log: string[] = []
  readonly doc = visitor()
  readonly farm: Partial<FarmRoomView> = { robbable: true, theftsSuffered: 0, theftCeiling: 10 }
  /** Set while the visitor walks to something. */
  arrive: (() => void) | undefined
  steppedTo: Vec2 | undefined
  private readonly thefts = {
    isTaking: false,
    request: (what: StealRequest) => {
      this.log.push(`asks for ${JSON.stringify(what)}`)
      this.thefts.isTaking = true
    },
    refuse: (reason: string | undefined) => this.log.push(`no: ${reason}`),
  }
  readonly chores = new FarmerChores({
    clearing: {
      isBusy: false,
      isSwinging: false,
      stageOf: () => null,
      order: () => false,
      stop: () => {},
      quote: () => ({ refusal: null, energy: 0 }),
      refuse: () => {},
    },
    plots: NO_PLOTS,
    numbers: { show: () => {}, refuse: () => this.log.push('the numbers say no') },
    feedback: { on: () => {} },
    walkBeside: (_place, use) => {
      this.arrive = () => {
        this.arrive = undefined
        use()
      }
      return true
    },
    isOnErrand: () => this.arrive !== undefined,
    walkLeft: () => 0,
    halt: () => (this.arrive = undefined),
    energy: () => 0,
    markedEnergy: () => 0,
  })
  readonly errands = new TheftErrands({
    thefts: this.thefts,
    chores: this.chores,
    taps: { offered: (target: Interactable) => ({ ...target, actions: [ACTION.walk, ACTION.dropChore] }) },
    farm: () => this.farm,
    store: { doc: this.doc, now: () => NOW },
    session: { reportPosition: ({ x, y }: Vec2) => this.log.push(`stands at ${x},${y}`) },
    player: { position: vec2(5, 5), walkPath: ([to]: Vec2[]) => (this.steppedTo = to) },
    walker: { stopFollowing: () => {} },
    isClear: () => true,
    toast: { show: (text: string) => this.log.push(text) },
  } as unknown as TheftErrandParts)

  /** The bar ended: taken, or broken off. */
  end() {
    this.thefts.isTaking = false
    this.chores.update()
  }
}

/** A ripe plant on a friend's plot. */
const plant = (u: number, v = 4): Loot => ({
  key: `plot:${u},${v}`,
  request: { u, v },
  place: { position: vec2(u + 0.5, v + 0.5) },
  isReady: () => true,
  picture: () => undefined,
  tapped: () => ({
    target: 'zone:plantio',
    anchor: vec2(0, 0),
    tile: vec2(u + 0.5, v + 0.5),
    actions: [ACTION.walk, ACTION.steal],
  }),
})

let visit: FakeVisit
beforeEach(() => {
  visit = new FakeVisit()
})

describe('TheftErrands', () => {
  it('takes one thing after another: says where he stands, asks the room, and waits for the end of the bar', () => {
    visit.errands.tell(plant(4))
    visit.errands.tell(plant(6))
    visit.arrive!()
    visit.chores.update()
    expect(visit.log).toEqual(['stands at 5,5', 'asks for {"u":4,"v":4}'])
    expect(visit.arrive).toBeUndefined()

    visit.end()
    visit.arrive!()
    expect(visit.log.at(-1)).toBe('asks for {"u":6,"v":4}')
  })

  it('tells at the tap what the day refuses already: nobody walks for nothing', () => {
    blockThefts(visit.doc, OWNER, NOW)
    visit.errands.tell(plant(4))
    expect(visit.log).toEqual([`no: ${THEFT_REFUSAL.caught}`])
    expect(visit.chores.isBusy).toBe(false)
  })

  it('takes no more orders than the visitor may still take there, the one under way counted', () => {
    for (let u = 0; u < THEFT.perThiefFarmDay; u++) visit.errands.tell(plant(u))
    visit.arrive!()
    visit.chores.update()
    visit.log.length = 0
    visit.errands.tell(plant(9))
    expect(visit.log).toEqual(['the numbers say no', THEFT_TEXT.mostToday(THEFT.perThiefFarmDay)])
    expect(visit.chores.all).toHaveLength(THEFT.perThiefFarmDay)
  })

  it('counts what others took from the farm today, and tells the most he gets there with what he took before', () => {
    Object.assign(visit.farm, { theftsSuffered: 4, theftCeiling: 5 })
    visit.doc.steal.takenFrom = { [OWNER]: { day: brazilDay(NOW), count: 1 } }
    visit.errands.tell(plant(4))
    visit.errands.tell(plant(6))
    expect(visit.log).toEqual(['the numbers say no', THEFT_TEXT.mostToday(2)])
  })

  it('offers to take out what he was told, and breaks its bar with a step back', () => {
    const told = plant(3)
    expect(visit.errands.target(told).actions).toContain(ACTION.steal)
    visit.errands.tell(told)
    expect(visit.errands.target(told).actions).toEqual([ACTION.walk, ACTION.dropChore])
    expect(visit.errands.target(plant(6)).actions).toContain(ACTION.steal)

    visit.arrive!()
    visit.chores.drop(visit.chores.onErrand(told.key)!.id)
    const farther = ({ x, y }: Vec2) => Math.hypot(x - 3.5, y - 4.5)
    expect(farther(visit.steppedTo!)).toBeGreaterThan(farther(vec2(5, 5)) + THEFT.stillTiles)
    // The room has yet to say that the bar broke.
    expect(visit.chores.isBusy).toBe(true)
    visit.end()
    expect(visit.chores.isBusy).toBe(false)
  })
})
