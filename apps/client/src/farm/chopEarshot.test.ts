import { vec2 } from '@ff2/shared'
import { expect, it } from 'vitest'
import { OTHERS_CHOP } from '../constants/wilds'
import { chopLoudness } from './chopEarshot'

it('hears a blow whole nearby, fainter with the distance and not at all across the hill', () => {
  const { wholeWithinTiles, silentFromTiles } = OTHERS_CHOP
  const from = (tiles: number) => chopLoudness(vec2(10 + tiles, 10), vec2(10, 10))
  expect(from(wholeWithinTiles)).toBe(1)
  expect(from((wholeWithinTiles + silentFromTiles) / 2)).toBeCloseTo(0.5)
  expect(from(silentFromTiles)).toBe(0)
  expect(from(silentFromTiles * 2)).toBe(0)
})
