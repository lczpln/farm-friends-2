import { expect, it } from 'vitest'
import { signed, trackSpan } from './reputationTrack'

it.each([
  [-100, 20, 0, 100],
  [-60, 40, 40, 100],
  [-1, 99, 99, 100],
  [0, 100, 100, 100],
  [1, 101, 100, 101],
  [60, 160, 100, 160],
  [100, 180, 100, 200],
])('places %i on the track', (score, marker, fillFrom, fillTo) => {
  expect(trackSpan(score, 0, 200, 40)).toEqual({ marker, fillFrom, fillTo })
})

it('signs both sides but not zero', () => {
  expect([-3, 0, 3].map(signed)).toEqual(['-3', '0', '+3'])
})
