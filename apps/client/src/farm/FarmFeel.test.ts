import { expect, it, vi } from 'vitest'
import type { FeedbackEvents, FeedbackName, GameFeedback } from '../state/GameFeedback'
import { FarmFeel } from './FarmFeel'

vi.mock('phaser', () => ({ default: {} }))

const AT = { screenX: 180, screenY: 400 }

/** The feel over a pretend screen: what a tree felled and a ripe plot show there, in order. */
function feel() {
  const shown: string[] = []
  const listeners = new Map<FeedbackName, (event: never) => void>()
  const feedback = { on: (name: FeedbackName, listener: (event: never) => void) => listeners.set(name, listener) }
  const show = (text: string) => void shown.push(text)
  const parts = {
    labels: { rise: show, riseThenFly: show },
    hud: { isMenuOpen: false, pulseEnergy: () => show('energy bar'), pulseLevel: () => show('ring') },
    bag: { isOpen: false },
    levelUp: { xpLanded: () => {} },
    audio: { play: () => {} },
    screen: () => ({ width: 360, height: 640 }),
    farmer: () => ({ x: 180, headTop: 300 }),
  }
  new FarmFeel(feedback as unknown as GameFeedback, parts as unknown as ConstructorParameters<typeof FarmFeel>[1])
  const tell = <K extends FeedbackName>(name: K, event: FeedbackEvents[K]) => listeners.get(name)!(event as never)
  const work = () => {
    shown.length = 0
    tell('worked', { energy: 2, ...AT })
    tell('earned', { xp: 9, ...AT })
    tell('harvestJudged', { stars: 0, xp: 80, restedXp: 40, ...AT })
    return [...shown]
  }
  return { parts, work }
}

it('writes nothing over an open sheet: the energy bar and the ring alone tell of the work behind it', () => {
  const { parts, work } = feel()
  expect(work()).toEqual(['-2', 'energy bar', '+9 XP', '+40 XP'])
  parts.bag.isOpen = true
  expect(work()).toEqual(['energy bar', 'ring', 'ring'])
  parts.bag.isOpen = false
  parts.hud.isMenuOpen = true
  expect(work()).toEqual(['energy bar', 'ring', 'ring'])
})
