import { HOUR_MS, MINUTE_MS } from '@ff2/shared'
import { expect, it } from 'vitest'
import { isDurationCaption, waitWords } from './duration'
it('distinguishes work and machine durations from times of day and prices', () => {
  for (const line of ['Obra - 4 h 15 min', 'Obra - 2 min', '2h 00', 'Faltam 2 h 10 min', 'Falta 1 min', '4 h'])
    expect(isDurationCaption(line)).toBe(true)
  for (const line of ['Pronto', 'Obra - Tio volta às 5h', 'Hoje 7h30', 'Faltam 5 réis', '10 km/h', '-'])
    expect(isDurationCaption(line)).toBe(false)
})

it('says how long to wait by the minute, never zero', () => {
  expect(waitWords(4 * HOUR_MS + 25 * MINUTE_MS + 1)).toBe('4 h 26 min')
  expect(waitWords(5 * HOUR_MS)).toBe('5 h')
  expect(waitWords(1)).toBe('1 min')
})
