import { CASUAL_INCOME_PER_DAY } from '../constants/economy'

const POINTS: readonly (readonly [number, number])[] = [...CASUAL_INCOME_PER_DAY.entries()].sort((p, q) => p[0] - q[0])

/**
 * One DAY at a Nível (economy-balance.md): the casual player's income per day, read log-log between the measured
 * points like the economy tools do, and held flat past the first and last.
 */
export function dayIncomeAt(level: number): number {
  const first = POINTS[0]!
  if (level <= first[0]) return first[1]
  for (let i = 1; i < POINTS.length; i++) {
    const [x0, y0] = POINTS[i - 1]!
    const [x1, y1] = POINTS[i]!
    if (level <= x1) {
      const share = (Math.log(level) - Math.log(x0)) / (Math.log(x1) - Math.log(x0))
      return Math.exp(Math.log(y0) + share * (Math.log(y1) - Math.log(y0)))
    }
  }
  return POINTS[POINTS.length - 1]![1]
}
