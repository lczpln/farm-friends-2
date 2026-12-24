import { HOUR_MS, MINUTE_MS } from '@ff2/shared'

const MINUTES_IN_HOUR = HOUR_MS / MINUTE_MS

/** The same Atelier frame as the Wiki. Always keep the value in text. */
export const DURATION_ICON = 'relogio'

/** How long to wait, by the minute: "10 h 26 min", "5 h", "3 min". The last minute counts as a whole one. */
export function waitWords(ms: number): string {
  const minutes = Math.max(1, Math.ceil(ms / MINUTE_MS))
  const [hours, rest] = [Math.floor(minutes / MINUTES_IN_HOUR), minutes % MINUTES_IN_HOUR]
  return [hours && `${hours} h`, rest && `${rest} min`].filter(Boolean).join(' ')
}

/** Action captions come from works, busy machines and the press. Exclude hours of day. */
export function isDurationCaption(text: string): boolean {
  return /^(?:Obra - |Faltam? )?\d+(?: h(?: \d+ min)?| min|h \d{2})$/.test(text)
}
