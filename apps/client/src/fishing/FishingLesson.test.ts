import type Phaser from 'phaser'
import { expect, it, vi } from 'vitest'
import { FishingLesson } from './FishingLesson'

const { advance, paper, say } = vi.hoisted(() => ({
  say: vi.fn(),
  advance: vi.fn(),
  paper: {} as Phaser.GameObjects.GameObject,
}))
vi.mock('../ui/friends/FriendPortraits', () => ({
  FriendPortraits: class {
    async portraitOf() {
      return undefined
    }
  },
}))
vi.mock('../ui/headPortrait', () => ({}))
vi.mock('../ui/speechBox', () => ({
  openSpeechBox: () => ({
    say,
    owns: (object: unknown) => object === paper,
    bounds: () => ({ contains: (x: number, y: number) => x === 120 && y === 480 }),
    advance,
    container: { destroy: vi.fn() },
  }),
}))

it('reserves the lesson paper before Phaser registers it and leaves other taps to fishing', () => {
  const lesson = new FishingLesson({} as Phaser.Scene, 'mulher', () => 560, vi.fn())
  const tap = { x: 120, y: 480 } as Phaser.Input.Pointer
  lesson.show('wait')
  expect(lesson.takesTap(tap, [])).toBe(true)
  expect(advance).toHaveBeenCalledOnce()
  // Once registered, the normal pointer-up handler advances the line.
  expect(lesson.takesTap(tap, [paper])).toBe(true)
  expect(lesson.takesTap({ x: 120, y: 200 } as Phaser.Input.Pointer, [])).toBe(false)
  lesson.close()
  expect(lesson.takesTap(tap, [])).toBe(false)
  expect(advance).toHaveBeenCalledOnce()
})

it('keeps a cue the player tapped closed away until the next cue', () => {
  const lesson = new FishingLesson({} as Phaser.Scene, 'mulher', () => 560, vi.fn())
  lesson.show('strike')
  say.mock.lastCall![1]()
  expect(lesson.visible).toBe(false)
  // Fishing asks for the cue again on every frame.
  lesson.show('strike')
  expect(lesson.visible).toBe(false)
  lesson.show('fight')
  expect(lesson.visible).toBe(true)
})

it.each([
  ['mulher', 'prima'],
  ['homem', 'primo'],
] as const)('introduces Ana once to her %s cousin', (body, word) => {
  const lesson = new FishingLesson({} as Phaser.Scene, body, () => 560, vi.fn())
  const done = vi.fn()
  lesson.introduce(done)
  const [lines, finish] = say.mock.lastCall!
  expect(lines).toHaveLength(2)
  expect(lines[0]).toContain('Oi, ' + word + '!')
  expect(lines[1]).toContain('Pandora')
  expect(done).not.toHaveBeenCalled()
  finish()
  finish()
  expect(done).toHaveBeenCalledOnce()
  expect(lesson.visible).toBe(false)
})
