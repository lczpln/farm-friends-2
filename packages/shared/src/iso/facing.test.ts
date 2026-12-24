import { expect, it } from 'vitest'
import { turnedFacing } from './facing'

it('turns a facing both ways, past the ends of the round', () => {
  expect(turnedFacing('down-right', 1)).toBe('down')
  expect(turnedFacing('down', -1)).toBe('down-right')
  expect(turnedFacing('left', 8)).toBe('left')
})
