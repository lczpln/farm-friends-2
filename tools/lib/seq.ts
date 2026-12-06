/** Sequence helpers for code ported from Python loops (range, zip, reversed strings). */

/** Whole numbers from start up to (not including) stop; range(stop) starts at 0. */
export function range(start: number, stop?: number, step = 1): number[] {
  const [from, to] = stop === undefined ? [0, start] : [start, stop]
  const out: number[] = []
  if (step > 0) for (let i = from; i < to; i += step) out.push(i)
  else for (let i = from; i > to; i += step) out.push(i)
  return out
}

/** Pairs items of two lists by position, as long as the shorter one. */
export function zip<A, B>(a: readonly A[], b: readonly B[]): [A, B][] {
  return Array.from({ length: Math.min(a.length, b.length) }, (_, i) => [a[i]!, b[i]!])
}

/** A string read right to left (Python's s[::-1]). */
export function reversed(text: string): string {
  return [...text].reverse().join('')
}
