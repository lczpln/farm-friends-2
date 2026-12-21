/** How the wiki writes numbers, in pt-BR: réis with thousand dots, durations in hours and minutes, shares in %. */
export { formatDuration as duration } from '@ff2/shared'
import { MULTIPLIER_DECIMALS, PERCENT } from './constants'

const locale = 'pt-BR'

export function number(value: number, decimals = 0): string {
  return value.toLocaleString(locale, { minimumFractionDigits: 0, maximumFractionDigits: decimals })
}

export const reis = (value: number): string => `${number(value)} réis`

export const percent = (share: number): string => `${number(share * PERCENT)}%`

export const multiplier = (value: number): string => `${number(value, MULTIPLIER_DECIMALS)}×`
