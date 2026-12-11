import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { WALK_CYCLE_FRAMES, WALK_DRAWN_FPS, WALK_STEP_FRAMES } from '../constants/character'
import { WalkSteps } from './WalkSteps'

/** The walk cycle as art/characters/<body>.json writes it: its frames and the ones where a foot lands. */
interface WalkArt {
  frames: number
  fps: number
  events?: { frame: number; name: string }[]
}

const BODIES = ['homem', 'mulher']
const STEP_EVENT = 'step'
const walkOf = (body: string): WalkArt =>
  JSON.parse(readFileSync(new URL(`../../../../art/characters/${body}.json`, import.meta.url), 'utf8')).cycles.walk

describe('walk footsteps', () => {
  for (const body of BODIES) {
    it(`${body}: the step frames are the frames where the walk's feet land`, () => {
      const walk = walkOf(body)
      expect(walk.frames).toBe(WALK_CYCLE_FRAMES)
      expect(walk.fps).toBe(WALK_DRAWN_FPS)
      expect(walk.events?.filter((event) => event.name === STEP_EVENT).map((event) => event.frame)).toEqual(
        WALK_STEP_FRAMES,
      )
    })
  }

  it('lands a step on each step frame, once, also when a slow frame runs past it', () => {
    const steps = new WalkSteps(WALK_CYCLE_FRAMES)
    const seen = [0, 0, 1, 2, 3, 4, 4, 5, 7, 1].map((frame) => steps.update(frame))
    // 0 lands at once; 4 lands once; 7 -> 1 wraps past frame 0.
    expect(seen).toEqual([true, false, false, false, false, true, false, false, false, true])
  })

  it('lands nothing while standing, and the first frame of a new walk counts', () => {
    const steps = new WalkSteps(WALK_CYCLE_FRAMES)
    expect(steps.update(undefined)).toBe(false)
    expect(steps.update(2)).toBe(false)
    expect(steps.update(undefined)).toBe(false)
    expect(steps.update(0)).toBe(true)
  })
})
