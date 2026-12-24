import { describe, expect, it } from 'vitest'
import { DEED_SIGNING } from '../../constants/entry'
import { penPath, writingMs } from './penPath'

describe('the quill on the deed', () => {
  it('follows the stroke it is on instead of jumping to a letter’s other end', () => {
    // A tall letter: its stem climbs from the line while its foot stays down there.
    const columns = [
      [9, 10],
      [6, 7, 10],
      [3, 10],
      [2, 10],
    ]
    expect(penPath(columns)).toEqual([10, 10, 10, 10])
    expect(penPath([[3], [4, 9], [5, 9], [6, 9]])).toEqual([3, 4, 5, 6])
  })

  it('stays at its height over the gap between two words, and starts on the first ink', () => {
    expect(penPath([[], [5], [], [], [8]])).toEqual([5, 5, 5, 5, 8])
  })

  it('takes longer over a longer name, within what a player waits for', () => {
    expect(writingMs('Sol')).toBe(DEED_SIGNING.shortestMs)
    expect(writingMs('Sítio das Araras')).toBe(16 * DEED_SIGNING.letterMs)
    expect(writingMs('W'.repeat(80))).toBe(DEED_SIGNING.longestMs)
  })
})
