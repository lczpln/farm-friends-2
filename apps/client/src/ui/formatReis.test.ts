import { describe, expect, it } from 'vitest'
import { formatReis } from './formatReis'

describe('formatReis', () => {
  it('splits thousands with dots, pt-BR style', () => {
    expect(formatReis(0)).toBe('0')
    expect(formatReis(999)).toBe('999')
    expect(formatReis(1000)).toBe('1.000')
    expect(formatReis(17400)).toBe('17.400')
    expect(formatReis(1234567)).toBe('1.234.567')
    expect(formatReis(-2500)).toBe('-2.500')
  })
})
