/** How the wiki writes numbers, in pt-BR: réis with thousand dots, durations in hours and minutes, shares in %. */
export { formatDuration as duration } from '@ff2/shared'
import { HOUR_MS, MINUTE_MS } from '@ff2/shared'
import { MULTIPLIER_DECIMALS, PERCENT, PLURAL_FROM } from './constants'

const locale = 'pt-BR'

export function number(value: number, decimals = 0): string {
  return value.toLocaleString(locale, { minimumFractionDigits: 0, maximumFractionDigits: decimals })
}

export const reis = (value: number): string => `${number(value)} réis`

/** From the first of the values to the last: "1.790 a 6.110 réis". */
export const reisRange = (values: readonly number[]): string => `${number(values[0]!)} a ${reis(values.at(-1)!)}`

/** Always in hours, for work that only counts by day: 24 hours of it are not "1 dia". */
export const hours = (ms: number): string => `${number(ms / HOUR_MS, 1)} h`

/** A minute of the day as its hour: "5h". */
export const hourOf = (minute: number): string => `${number(minute / (HOUR_MS / MINUTE_MS))}h`

export const percent = (share: number): string => `${number(share * PERCENT)}%`

export const multiplier = (value: number): string => `${number(value, MULTIPLIER_DECIMALS)}×`

/** A multiplier inside a sentence: "1,6 vez", "2,2 vezes". */
export const times = (value: number): string =>
  `${number(value, MULTIPLIER_DECIMALS)} ${value < PLURAL_FROM ? 'vez' : 'vezes'}`

/** A name that stays on one line, for the narrow columns of a table; what is in brackets after it may go to the next. */
export const unbroken = (name: string): string => name.replaceAll(/ (?!\()/g, '\u00a0')

export const capitalized = (name: string): string => name.charAt(0).toUpperCase() + name.slice(1)

/** "alface, couve e cebola". */
export const listed = (names: readonly string[]): string =>
  names.length > 1 ? `${names.slice(0, -1).join(', ')} e ${names.at(-1)}` : (names[0] ?? '')
