import { expect, it } from 'vitest'
import { dragSteps } from './dragSteps'

it('follows the finger by whole steps, and never shakes under one that rests between two places', () => {
  const step = 0.25
  const follow = (travels: number[]) => {
    let held = 0
    return travels.map((travelled) => (held = dragSteps(travelled, step, held)))
  }
  expect(follow([0.24, 0.5, 1, 0.75, -0.25])).toEqual([1, 2, 4, 3, -1])
  // A finger at rest right between two places trembles by a px or two.
  expect(new Set(follow([0.125, 0.11, 0.14, 0.12, 0.13])).size).toBe(1)
  expect(new Set(follow([0.25, 0.125, 0.11, 0.14, 0.12, 0.13])).size).toBe(1)
})
