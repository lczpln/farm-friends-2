import type Phaser from 'phaser'
import { expect, it, vi } from 'vitest'
import { LevelMedal } from './LevelMedal'

vi.mock('phaser', () => ({
  default: {
    Geom: { Circle: class {} },
    Input: { Events: {} },
    Math: { Linear: (from: number, to: number, share: number) => from + (to - from) * share },
    TintModes: {},
  },
}))
const { texts } = vi.hoisted(() => ({ texts: [] as { text: string }[] }))
vi.mock('../paperSlice', () => ({
  addScreenText: (_scene: unknown, _font: string, text: string) => {
    const shown = chained({ text })
    shown.setText = (next: string) => {
      shown.text = next
      return shown
    }
    texts.push(shown as unknown as { text: string })
    return shown
  },
}))
vi.mock('../textInk', () => ({ centreInkOn: () => {} }))
vi.mock('../kit/Sparks', () => ({
  Sparks: class {
    burst() {}
  },
}))
vi.mock('../kit/Pip', () => ({
  Pip: class {
    setPosition() {}
  },
}))
vi.mock('./DropShadow', () => ({
  DropShadow: class {
    setVisible() {}
  },
}))
vi.mock('../../jar/RingSitter', () => ({
  RingSitter: class {
    follow() {}
    stir() {}
    setAway() {}
  },
}))

/** An object whose every other method answers itself, as Phaser's setters do. */
function chained(own: Record<string, unknown>): Record<string, unknown> {
  const self: Record<string, unknown> = new Proxy(own, {
    get: (target, key: string) => (key in target ? target[key] : () => self),
  })
  return self
}

interface Step {
  delay?: number
  onStart?: () => void
  onComplete?: () => void
}

/** The medal at Nível 9 on a scene whose tweens stand still: each test plays the steps it wants. */
function medalAtNine() {
  texts.length = 0
  const steps: Step[][] = []
  const chain = ({ tweens }: { tweens: Step[] }) => {
    steps.push(tweens)
    return { stop: () => {} }
  }
  const added: Step[] = []
  const add = (step: Step) => {
    added.push(step)
    return { stop: () => {} }
  }
  const canvas = { context: { createImageData: () => ({ data: [] }), putImageData: () => {} }, refresh: () => {} }
  const scene = {
    textures: { exists: () => false, createCanvas: () => canvas },
    add: { image: (x: number, y: number) => chained({ x, y }) },
    tweens: { chain, add, killTweensOf: () => {} },
  }
  const start = { share: 0.9, rested: 0.9 }
  const on = { press: () => {}, play: () => {} }
  const medal = new LevelMedal(scene as unknown as Phaser.Scene, 9, start, false, on)
  return { medal, steps, added, numbers: () => texts.map(({ text }) => text) }
}

const TEN = { share: 0.1, rested: 0.1 }

it.each([
  ['another "+XP" lands', (medal: LevelMedal) => medal.show(10, { share: 0.2, rested: 0.2 })],
  ['the jar pours its bonus', (medal: LevelMedal) => medal.growRested(0.5)],
])('shows the new Nível when %s before its ring has closed', (_what, interrupt) => {
  const { medal, numbers } = medalAtNine()
  medal.show(10, TEN)
  expect(numbers()).toEqual(['9', '9'])
  interrupt(medal)
  expect(numbers()).toEqual(['10', '10'])
})

it('starts the new level from an empty ring when more XP lands during the flash', () => {
  const { medal, steps } = medalAtNine()
  medal.show(10, TEN)
  const [closing, flash] = steps[0]!
  closing!.onComplete!()
  flash!.onStart!()
  medal.show(10, { share: 0.2, rested: 0.2 })
  expect(medal['shown']).toEqual({ share: 0, rested: 0 })
})

it('comes back from the show with a full ring, which runs down to the XP that landed meanwhile', () => {
  const { medal, added } = medalAtNine()
  medal.show(10, TEN)
  medal.setAway(true)
  const landed = { share: 0.4, rested: 0.7 }
  medal.show(10, landed)
  medal.setAway(false, { scaleX: 1, scaleY: 1, ms: 100 })
  expect(medal['shown']).toEqual({ share: 1, rested: 1 })
  const drain = added.find(({ delay }) => delay !== undefined)!
  expect(drain.delay).toBe(200)
  drain.onComplete!()
  expect(medal['shown']).toEqual(landed)
})
