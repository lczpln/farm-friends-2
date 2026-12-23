import { describe, expect, it } from 'vitest'
import { overhangRuns } from './edgeOverhang'

/** A ground whose right edge is x = 12. */
const GROUND = [
  { x: 0, y: 0 },
  { x: 12, y: 0 },
  { x: 12, y: 20 },
  { x: 0, y: 20 },
]

/** '#' = a drawn pixel. */
const pictureOf = (rows: readonly string[]) =>
  rows.flatMap((row) => [...row].flatMap((pixel) => [0, 0, 0, pixel === '#' ? 255 : 0]))

describe('a picture past the ground edge (#275)', () => {
  it('lists only its drawn pixels outside the ground, in rows', () => {
    const rgba = pictureOf(['####', '.#.#', '##..'])
    expect(overhangRuns(rgba, { width: 4, height: 3 }, { x: 10, y: 5 }, GROUND)).toEqual([
      { x: 12, y: 5, width: 2 },
      { x: 13, y: 6, width: 1 },
    ])
  })
})
