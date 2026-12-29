import {
  createPlayerDoc,
  defaultStarterLook,
  FARM_MSG,
  LUCK,
  LUCK_REFUSAL,
  luckThrownToday,
  creditLuck,
  vec2,
  type LuckRequest,
} from '@ff2/shared'
import { beforeEach, describe, expect, it } from 'vitest'
import { FarmerChores, NO_PLOTS } from '../chores/FarmerChores'
import { ACTION } from '../constants/interaction'
import { LUCK_REFUSAL_TEXT, LUCK_THROW } from '../constants/luck'
import { LuckErrands, type LuckErrandParts, type LuckyPlant } from './LuckErrands'

const NOW = Date.UTC(2026, 11, 29, 15)
const OWNER = 'bia'

/** A friend visiting: the way to each plant, the game's clock, and what the room is asked. */
class FakeVisit {
  readonly thrown: LuckRequest[] = []
  readonly told: string[] = []
  readonly heard: string[] = []
  readonly state = { luckReceived: 0 }
  readonly doc = createPlayerDoc({
    id: 'ana',
    look: defaultStarterLook('mulher'),
    farm: { name: 'ana', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: NOW,
  })
  arrive: (() => void) | undefined
  private cycle: string | undefined
  private clock = 0
  private timers: { at: number; run: () => void }[] = []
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
    numbers: { show: () => {}, refuse: () => {} },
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
  readonly errands = new LuckErrands({
    scene: {
      events: { once: () => {} },
      time: {
        delayedCall: (ms: number, run: () => void) => {
          const timer = { at: this.clock + ms, run }
          this.timers.push(timer)
          return { remove: () => (this.timers = this.timers.filter((t) => t !== timer)) }
        },
      },
    },
    room: {
      state: this.state,
      connection: { isOpen: true },
      onMessage: () => () => {},
      send: (type: string, request: LuckRequest) => {
        expect(type).toBe(FARM_MSG.throwLuck)
        this.thrown.push(request)
        // The room's yes comes back as the visitor's own doc.
        this.state.luckReceived++
        creditLuck(this.doc, OWNER, NOW)
      },
    },
    chores: this.chores,
    taps: { offered: () => undefined },
    store: { doc: this.doc, now: () => NOW },
    session: { reportPosition: () => {} },
    player: {
      position: vec2(5, 5),
      sprite: { depth: 0 },
      face: () => {},
      startWork: (cycle: string) => (this.cycle = cycle),
      endWork: () => (this.cycle = undefined),
      isDoing: (cycle: string) => this.cycle === cycle,
      pointOf: () => undefined,
    },
    walker: { stopFollowing: () => {} },
    effects: { holdIn: () => {} },
    powder: { throwOn: () => {} },
    audio: { play: (id: string) => this.heard.push(id) },
    toast: { show: (text: string) => this.told.push(text) },
    feedback: { emit: () => {} },
  } as unknown as LuckErrandParts)

  constructor() {
    this.doc.steal.visit = { ownerId: OWNER, farm: 'Sítio da Bia', x: 5, y: 5, caught: false, thefts: 0 }
  }

  /** Walks to the next plant and lets `ms` of the throw go by. */
  throwFor(ms: number) {
    this.chores.update()
    this.arrive!()
    this.pass(ms)
  }

  pass(ms: number) {
    this.clock += ms
    const due = this.timers.filter(({ at }) => at <= this.clock)
    this.timers = this.timers.filter(({ at }) => at > this.clock)
    for (const { run } of due) run()
    this.chores.update()
  }

  /** A step on his way elsewhere. */
  stepAway() {
    this.cycle = undefined
    this.chores.update()
  }
}

const plant = (u: number, v = 4): LuckyPlant => ({
  key: `luck:${u},${v}`,
  request: { u, v },
  place: { position: vec2(u + 0.5, v + 0.5) },
  isReady: () => true,
  picture: () => undefined,
  tapped: () => ({
    target: 'zone:plantio',
    anchor: vec2(0, 0),
    tile: vec2(u + 0.5, v + 0.5),
    actions: [ACTION.walk, ACTION.wishLuck],
  }),
})

let visit: FakeVisit
beforeEach(() => {
  visit = new FakeVisit()
})

describe('LuckErrands', () => {
  it('asks the room as the powder leaves the hands, and a step before that keeps it', () => {
    visit.errands.tell(plant(4))
    visit.throwFor(LUCK_THROW.impactMs - 1)
    visit.stepAway()
    visit.pass(LUCK_THROW.ms)
    expect(visit.thrown).toEqual([])

    visit.errands.tell(plant(4))
    visit.throwFor(LUCK_THROW.impactMs)
    expect(visit.thrown).toEqual([{ u: 4, v: 4 }])
  })

  it('is heard as the hands swish and then as the powder leaves them, which a step in between keeps silent', () => {
    const { swish, sound, impactMs, ms } = LUCK_THROW
    visit.errands.tell(plant(4))
    visit.throwFor(impactMs - swish.leadMs - 1)
    expect(visit.heard).toEqual([])
    visit.pass(1)
    expect(visit.heard).toEqual([swish.sound])
    visit.stepAway()
    visit.pass(ms)
    expect(visit.heard).toEqual([swish.sound])

    visit.errands.tell(plant(4))
    visit.throwFor(impactMs)
    expect(visit.heard.slice(1)).toEqual([swish.sound, sound])
  })

  it('takes as many orders as he has powders left, one just thrown never counted twice', () => {
    visit.errands.tell(plant(0))
    visit.throwFor(LUCK_THROW.impactMs)
    for (let u = 1; u < LUCK.perFriendFarmDay; u++) visit.errands.tell(plant(u))
    expect(visit.told).toEqual([])
    visit.errands.tell(plant(9))
    expect(visit.told).toEqual([LUCK_REFUSAL_TEXT[LUCK_REFUSAL.friendLimit]])

    visit.pass(LUCK_THROW.ms)
    for (let u = 1; u < LUCK.perFriendFarmDay; u++) visit.throwFor(LUCK_THROW.ms)
    expect(luckThrownToday(visit.doc, OWNER, NOW)).toBe(LUCK.perFriendFarmDay)
    expect(visit.chores.isBusy).toBe(false)
  })

  it('says at the tap that the farm had all its luck today: nobody walks for nothing', () => {
    visit.state.luckReceived = LUCK.perFarmDay
    visit.errands.tell(plant(4))
    expect(visit.told).toEqual([LUCK_REFUSAL_TEXT[LUCK_REFUSAL.farmLimit]])
    expect(visit.chores.isBusy).toBe(false)
  })
})
