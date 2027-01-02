import type { DayOfYear, YearSpan } from '@ff2/shared'
import { LEAP_YEAR } from './constants'

/** "fevereiro" for 2. */
export const monthOf = (month: number): string =>
  new Date(Date.UTC(LEAP_YEAR, month - 1)).toLocaleDateString('pt-BR', { month: 'long', timeZone: 'UTC' })
const lastDayOf = (month: number): number => new Date(Date.UTC(LEAP_YEAR, month, 0)).getUTCDate()
const dayOf = ({ month, day }: DayOfYear): string => `${day === 1 ? '1º' : day} de ${monthOf(month)}`

/** "fevereiro", "junho e julho", "junho a agosto", "1º de dezembro a 6 de janeiro". */
export function spanWords({ from, to }: YearSpan): string {
  const wholeMonths = from.day === 1 && to.day === lastDayOf(to.month)
  if (!wholeMonths) return `${dayOf(from)} a ${dayOf(to)}`
  if (from.month === to.month) return monthOf(from.month)
  return [monthOf(from.month), monthOf(to.month)].join(to.month - from.month === 1 ? ' e ' : ' a ')
}
