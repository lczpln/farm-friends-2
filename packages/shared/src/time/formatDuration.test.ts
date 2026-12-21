import { it, expect } from 'vitest'
import { MINUTE_MS } from '../constants/time'
import { formatDuration } from './formatDuration'

it.each([
  [2, '2 min'],
  [60, '1 h'],
  [65, '1 h 05'],
  [330, '5 h 30'],
  [1440, '1 dia'],
  [1800, '30 h'],
  [2880, '2 dias'],
] as const)('formats %i minutes in the bag and Wiki', (minutes, expected) => {
  expect(formatDuration(minutes * MINUTE_MS)).toBe(expected)
})
