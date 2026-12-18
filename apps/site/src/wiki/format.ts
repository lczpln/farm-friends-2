/** How the wiki writes numbers, in pt-BR: réis with thousand dots, durations in hours and minutes, shares in %. */
import { DAY_MS, HOUR_MS, MINUTE_MS } from '@ff2/shared'
import { MINUTE_DIGITS, MULTIPLIER_DECIMALS, PERCENT } from './constants'

const locale = 'pt-BR'

export function number(value: number, decimals = 0): string {
  return value.toLocaleString(locale, { minimumFractionDigits: 0, maximumFractionDigits: decimals })
}

export const reis = (value: number): string => `${number(value)} réis`

export const percent = (share: number): string => `${number(share * PERCENT)}%`

export const multiplier = (value: number): string => `${number(value, MULTIPLIER_DECIMALS)}×`

/** "2 min", "4 h", "1 h 30", "5 dias": the largest unit that keeps the figure short. */
export function duration(ms: number): string {
  if (ms >= DAY_MS && ms % DAY_MS === 0) {
    const days = ms / DAY_MS
    return days === 1 ? '1 dia' : `${number(days)} dias`
  }
  const minutes = Math.round(ms / MINUTE_MS)
  const hours = Math.floor(ms / HOUR_MS)
  if (hours === 0) return `${number(minutes)} min`
  const rest = minutes - hours * (HOUR_MS / MINUTE_MS)
  return rest === 0 ? `${number(hours)} h` : `${number(hours)} h ${String(rest).padStart(MINUTE_DIGITS, '0')}`
}
