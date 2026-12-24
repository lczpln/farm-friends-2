import { DEED_SIGNING } from '../../constants/entry'

/**
 * Where a pen's point stands at each column of a written line, from the rows that hold ink there: the ink nearest to
 * where the point was, so it follows one stroke instead of jumping between a letter's top and foot. Between words it
 * stays at its height.
 */
export function penPath(inkRows: readonly (readonly number[])[]): number[] {
  const first = inkRows.find((rows) => rows.length > 0)
  let y = first ? first[first.length - 1]! : 0
  return inkRows.map((rows) => {
    if (rows.length > 0) y = rows.reduce((best, row) => (Math.abs(row - y) < Math.abs(best - y) ? row : best))
    return y
  })
}

/** How long the quill takes over a name: a steady hand, never too quick to see nor so slow that the player waits. */
export function writingMs(name: string): number {
  const { letterMs, shortestMs, longestMs } = DEED_SIGNING
  return Math.min(longestMs, Math.max(shortestMs, [...name].length * letterMs))
}
