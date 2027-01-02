/**
 * The order a book shows its rows in, given by Nível. As Tia Lurdinha's seeds (Lucas 2026-12-27): what can be made now,
 * from the newest dish to the oldest, then what lacks something, then the locked ones, the next to unlock first.
 */
export function inBookOrder<Row extends { available: boolean; locked: boolean }>(rows: readonly Row[]): Row[] {
  const newestFirst = rows.filter(({ locked }) => !locked).reverse()
  return [
    ...newestFirst.filter(({ available }) => available),
    ...newestFirst.filter(({ available }) => !available),
    ...rows.filter(({ locked }) => locked),
  ]
}
