/** The grid closing up after a trade took a whole stack: where each stack stood before, and how far it has come. */
export interface CloseUp {
  /** By cell: the cell its stack stood in, or undefined for one that was not on the page. */
  readonly from: readonly (number | undefined)[]
  /** 0 while what was sold shrinks away, 1 once every stack is in its cell. */
  share: number
}

/** Where each stack of `after` stood in `before`, or undefined when none of them moved. */
export function closeUpOf<T>(
  before: readonly T[],
  after: readonly T[],
  same: (a: T, b: T) => boolean,
): CloseUp | undefined {
  const taken = new Set<number>()
  const from = after.map((stack) => {
    const was = before.findIndex((old, i) => !taken.has(i) && same(old, stack))
    if (was < 0) return undefined
    taken.add(was)
    return was
  })
  return from.every((was, i) => was === i) ? undefined : { from, share: 0 }
}

/**
 * How a cell's stack is drawn meanwhile: `cells` to the side of its place, at `size` of its own. One that comes from
 * another row (or page) would cross the whole sheet, so it grows in its new cell instead.
 */
export function closingUp(
  closeUp: CloseUp | undefined,
  cell: number,
  columns: number,
): { cells: number; size: number } {
  const still = { cells: 0, size: 1 }
  if (!closeUp || closeUp.share >= 1 || cell >= closeUp.from.length) return still
  const was = closeUp.from[cell]
  if (was === cell) return still
  if (was === undefined || Math.floor(was / columns) !== Math.floor(cell / columns))
    return { cells: 0, size: closeUp.share }
  return { cells: (was - cell) * (1 - closeUp.share), size: 1 }
}
