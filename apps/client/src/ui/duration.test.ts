import { expect, it } from 'vitest'
import { isDurationCaption } from './duration'
it('distinguishes work and machine durations from times of day and prices', () => {
  for (const line of ['Obra - 4 h 15 min', 'Obra - 2 min', '2h 00', 'Faltam 2 h 10 min', 'Falta 1 min', '4 h'])
    expect(isDurationCaption(line)).toBe(true)
  for (const line of ['Pronto', 'Obra - Tio volta às 5h', 'Hoje 7h30', 'Faltam 5 réis', '10 km/h', '-'])
    expect(isDurationCaption(line)).toBe(false)
})
