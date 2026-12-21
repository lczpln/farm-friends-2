import type Phaser from 'phaser'
import { expect, it, vi } from 'vitest'
import { GameAudio } from './GameAudio'
import { SOUND } from '../constants/audio'

vi.mock('phaser', () => ({ default: { Scenes: { Events: { SHUTDOWN: 'shutdown' } } } }))

it('reverses a fading greenhouse ambience on a quick return and disposes both loops on shutdown', () => {
  const outside = 'amb_campo'
  const add = vi.fn((key: string) => ({ key, play: vi.fn(), destroy: vi.fn() }))
  const pending = new Set<() => void>()
  const scene = {
    cache: { json: { get: () => undefined }, audio: { exists: () => true } },
    game: { registry: new Map(), sound: {} },
    events: { once: vi.fn() },
    sound: { add },
    tweens: {
      add: ({ onComplete }: { onComplete: () => void }) => {
        pending.add(onComplete)
        return { stop: () => pending.delete(onComplete) }
      },
    },
  }
  const audio = new GameAudio(scene as unknown as Phaser.Scene)
  audio.playAmbience(SOUND.greenhouse)
  audio.playAmbience(outside)
  audio.playAmbience(SOUND.greenhouse)
  expect(add.mock.calls.map(([key]) => key)).toEqual([SOUND.greenhouse, outside])
  const inside = add.mock.results[0]!.value
  const yard = add.mock.results[1]!.value
  for (const complete of pending) complete()
  expect(yard.destroy).toHaveBeenCalledOnce()
  expect(inside.destroy).not.toHaveBeenCalled()
  audio.stopAll()
  expect(inside.destroy).toHaveBeenCalledOnce()
  expect(yard.destroy).toHaveBeenCalledOnce()
})
