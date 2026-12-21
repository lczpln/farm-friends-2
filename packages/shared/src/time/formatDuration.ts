import { DAY_MS, HOUR_MS, MINUTE_MS } from '../constants/time'
const MINUTE_DIGITS = 2
const number = (value: number) => value.toLocaleString('pt-BR')
/** "2 min", "4 h", "1 h 30", "5 dias": the largest unit that keeps the figure short. */
export function formatDuration(ms: number): string {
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
