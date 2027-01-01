import { addItem, createPlayerDoc, defaultStarterLook, dishOf, SATIETY, type PlayerDoc } from '@ff2/shared'
import { describe, expect, it, vi } from 'vitest'
import { SOUND } from '../constants/audio'
import { biteSoundOf, MEAL_SHOW } from '../constants/meals'
import { MealTime, type MealTimeParts } from './MealTime'
import type { Swallow } from './swallow'

vi.mock('./EatenDish', () => ({ EatenDish: vi.fn() }))

const NOW = Date.UTC(2026, 11, 29, 12)
const DISH = 'pamonha'
const { level: DISH_LEVEL, energy: ENERGY } = dishOf(DISH)!

function tableFor(energy: number, canShow = true, viewFollows = true) {
  const doc: PlayerDoc = createPlayerDoc({
    id: 'owner',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: NOW,
  })
  Object.assign(doc.progress, { level: DISH_LEVEL })
  Object.assign(doc.energy, { current: energy, updatedAt: NOW })
  doc.inventory = []
  addItem(doc.inventory, DISH, 1)
  const order: string[] = []
  const timers: { ms: number; run: () => void }[] = []
  let cycle: string | undefined
  const ui = {
    bag: { close: vi.fn(() => order.push('bag closes')) },
    hud: { holdEnergy: vi.fn(), pulseEnergy: vi.fn(), energyCentre: () => ({ x: 0, y: 0 }) },
    toast: { show: vi.fn(), showCooldown: vi.fn() },
    audio: { play: vi.fn() },
    labels: { riseThenFly: vi.fn() },
  }
  const parts = {
    scene: { time: { delayedCall: (ms: number, run: () => void) => timers.push({ ms, run }) } },
    swallow: vi.fn<Swallow>((_dish, _quality, done) => {
      order.push('eaten')
      done(ENERGY)
    }),
    store: { doc, now: () => NOW },
    player: {
      sprite: { x: 0, y: 0 },
      headAboveFoot: 40,
      turnTo: vi.fn(),
      startWork: (next: string) => (cycle = next),
      isDoing: (asked: string) => cycle === asked,
      endWork: () => (cycle = undefined),
      holdPose: vi.fn(),
    },
    walker: { viewFollows, recentre: vi.fn() },
    ui,
    toScreen: () => ({ x: 0, y: 0 }),
    canShow: () => canShow,
    onTheirFeet: (run: () => void) => {
      order.push('on their feet')
      run()
    },
    putWorkDown: () => order.push('work put down'),
  }
  const meals = new MealTime(parts as unknown as MealTimeParts)
  /** Runs what was due up to `ms`. */
  const wait = (ms: number) => timers.splice(0).forEach((timer) => (timer.ms <= ms ? timer.run() : timers.push(timer)))
  return { meals, parts, ui, order, wait, cycle: () => cycle }
}

describe('eating a dish from the Bolsa', () => {
  it('closes the Bolsa first, and the farm waits until the last chew', () => {
    const { meals, parts, ui, order, wait, cycle } = tableFor(10)
    meals.eat(DISH, 0)
    expect(order).toEqual(['bag closes', 'on their feet', 'work put down', 'eaten'])
    expect(parts.swallow).toHaveBeenCalledWith(DISH, 0, expect.any(Function))
    expect(cycle()).toBe('comer')
    // The bar fills as the energy lands in it, not before.
    expect(ui.hud.holdEnergy).toHaveBeenCalledWith(ENERGY)
    wait(MEAL_SHOW.biteMs)
    expect(ui.labels.riseThenFly.mock.calls[0]?.[0]).toBe(`+${ENERGY}`)
    expect(ui.audio.play).toHaveBeenLastCalledWith(SOUND.bite)
    expect(meals.isEating).toBe(true)
    wait(MEAL_SHOW.ms + MEAL_SHOW.biteHoldMs)
    expect(meals.isEating).toBe(false)
    expect(cycle()).toBeUndefined()
  })

  it('sounds like a bite from the hand and like a mouthful out of a bowl or a jar', () => {
    expect(biteSoundOf('pamonha')).toBe(SOUND.bite)
    expect(biteSoundOf('caldo-de-mandioca')).toBe(SOUND.mouthful)
    expect(biteSoundOf('geleia-de-jabuticaba')).toBe(SOUND.mouthful)
  })

  it('brings the view back to them before the dish goes up', () => {
    const { meals, parts, order, wait } = tableFor(10, true, false)
    meals.eat(DISH, 0)
    expect(parts.walker.recentre).toHaveBeenCalled()
    expect(order).not.toContain('eaten')
    wait(Infinity)
    expect(order).toContain('eaten')
  })

  it('leaves the Bolsa open and the dish in it with a full bar, or when it does not fit in the belly', () => {
    const full = tableFor(1_000)
    full.meals.eat(DISH, 0)
    expect(full.order).toEqual([])
    expect(full.ui.toast.show).toHaveBeenCalled()

    const fed = tableFor(10)
    fed.parts.store.doc.satisfiedUntil = NOW + SATIETY.emptiesInMs
    fed.meals.eat(DISH, 0)
    expect(fed.order).toEqual([])
    expect(fed.ui.toast.showCooldown).toHaveBeenCalled()
  })

  it('waits for a room to answer, and goes on when it refuses', () => {
    const { meals, parts, ui, cycle } = tableFor(10)
    let answer: (gained?: number) => void = () => {}
    parts.swallow.mockImplementation((_dish, _quality, done) => (answer = done))
    meals.eat(DISH, 0)
    expect(meals.isEating).toBe(true)
    expect(cycle()).toBeUndefined()
    answer(undefined)
    expect(meals.isEating).toBe(false)
    expect(cycle()).toBeUndefined()
    expect(ui.hud.holdEnergy).not.toHaveBeenCalled()
  })

  it('feeds them at once where they cannot be seen eating', () => {
    const { meals, ui, order } = tableFor(10, false)
    meals.eat(DISH, 0)
    expect(order).toEqual(['bag closes', 'eaten'])
    expect(ui.toast.show).toHaveBeenCalled()
    expect(meals.isEating).toBe(false)
  })
})
