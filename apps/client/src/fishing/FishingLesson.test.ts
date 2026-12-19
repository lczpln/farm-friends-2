import type Phaser from 'phaser'
import { expect, it, vi } from 'vitest'
import { FishingLesson } from './FishingLesson'

const { advance, paper } = vi.hoisted(() => ({ advance: vi.fn(), paper: {} as Phaser.GameObjects.GameObject }))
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
    holdLastPage: vi.fn(),
    say: vi.fn(),
    owns: (object: unknown) => object === paper,
    bounds: () => ({ contains: (x: number, y: number) => x === 120 && y === 480 }),
    advance,
    container: { destroy: vi.fn() },
  }),
}))

it('reserves the lesson paper before Phaser registers it and leaves other taps to fishing', () => {
  const lesson = new FishingLesson({} as Phaser.Scene, 'mulher', () => 560, vi.fn())
  const tap = { x: 120, y: 480 } as Phaser.Input.Pointer
  lesson.show('cast')
  expect(lesson.takesTap(tap, [])).toBe(true)
  expect(advance).toHaveBeenCalledOnce()
  // Once registered, the normal pointer-up handler advances the line.
  expect(lesson.takesTap(tap, [paper])).toBe(true)
  expect(lesson.takesTap({ x: 120, y: 200 } as Phaser.Input.Pointer, [])).toBe(false)
  lesson.close()
  expect(lesson.takesTap(tap, [])).toBe(false)
  expect(advance).toHaveBeenCalledOnce()
})
