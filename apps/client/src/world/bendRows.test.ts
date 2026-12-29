import { describe, expect, it } from 'vitest'
import { bendRows, type BentBand } from './bendRows'

const POT_TOP = 14
const PLANT_TOP = 48

/** How far each row of the plant goes, from its foot up. */
function shifts(reach: number): number[] {
  const bands: BentBand[] = []
  const count = bendRows(reach, POT_TOP, PLANT_TOP, bands)
  return Array.from({ length: PLANT_TOP }, (_, row) => {
    const over = bands.slice(0, count).filter((band) => row >= band.from && row < band.to)
    expect(over).toHaveLength(1)
    return over[0]!.shift
  })
}

describe('a plant that bends in the wind', () => {
  it('keeps its pot still and goes further row by row, one whole px at a time, up to the reach of its top', () => {
    const rows = shifts(3.2)
    expect(rows.slice(0, POT_TOP + 1).every((shift) => shift === 0)).toBe(true)
    for (let row = 1; row < rows.length; row++) expect([0, 1]).toContain(rows[row]! - rows[row - 1]!)
    expect(rows.at(-1)).toBe(3)
  })

  it('bends the other way as much', () => {
    expect(shifts(-3.2)).toEqual(shifts(3.2).map((shift) => 0 - shift))
  })

  it('is one still piece while its top would not go half a px', () => {
    expect(bendRows(0.4, POT_TOP, PLANT_TOP, [])).toBe(1)
    expect(shifts(0.4).every((shift) => shift === 0)).toBe(true)
  })
})
