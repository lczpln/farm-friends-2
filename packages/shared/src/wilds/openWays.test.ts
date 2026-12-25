import { describe, expect, it } from 'vitest'
import { onlyWays } from './openWays'

/** Lists the only ways of a map drawn as rows of text, `#` being solid. */
function onlyWaysOf(rows: readonly string[]): string[] {
  const isOnlyWay = onlyWays(rows[0]!.length, rows.length, ({ u, v }) => rows[v]![u] === '#')
  return rows.flatMap((row, v) => [...row].flatMap((_, u) => (isOnlyWay({ u, v }) ? [`${u},${v}`] : [])))
}

describe('onlyWays', () => {
  it('finds the gap in a wall and the cells of a one-cell lane, not open ground', () => {
    expect(onlyWaysOf(['..#..', '.....', '..#..'])).toEqual(['1,1', '2,1', '3,1'])
    expect(onlyWaysOf(['...', '...', '...'])).toEqual([])
    expect(onlyWaysOf(['....'])).toEqual(['1,0', '2,0'])
  })

  it('leaves alone a wall with two gaps, and looks at every part of the ground', () => {
    expect(onlyWaysOf(['.....', '..#..', '.....'])).toEqual([])
    expect(onlyWaysOf(['...#.', '####.', '...#.'])).toEqual(['1,0', '4,1', '1,2'])
  })

  it('finds the cell the walk starts from when it joins two parts', () => {
    expect(onlyWaysOf(['#.#', '...'])).toEqual(['1,1'])
    expect(onlyWaysOf(['..', '.#'])).toEqual(['0,0'])
  })
})
