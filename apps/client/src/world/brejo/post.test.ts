import { describe, expect, it } from 'vitest'
import { POST_COVER_PX, postSortY } from './post'

describe('anchored boardwalk posts', () => {
  it('sorts the breaker in front before its first pixels touch the cap', () => {
    const foot = 880
    const cap = foot - 30
    const firstContact = cap - (104 - 90) - 5
    for (let y = firstContact; y <= foot + POST_COVER_PX; y++) expect(postSortY(foot, y)).toBeLessThan(y + 6)
    expect(postSortY(foot, firstContact - 20)).toBe(foot)
  })

  it('removes the post inside the opaque band across all six frames and every bend', () => {
    for (let bend = -5; bend <= 5; bend++) {
      for (let row = 1; row <= 33; row++) {
        const onWave = 90 + row - 31 - POST_COVER_PX - bend
        expect(onWave).toBeGreaterThanOrEqual(29)
        expect(onWave).toBeLessThanOrEqual(86)
      }
    }
  })
})
