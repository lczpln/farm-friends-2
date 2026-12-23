import { describe, expect, it } from 'vitest'
import { letsGo } from './sheetDrag'

describe('letsGo', () => {
  const height = 700
  it('closes a sheet pulled far down, however slowly', () => {
    expect(letsGo(200, height, 0)).toBe(true)
  })
  it('closes a sheet flung down with a short pull', () => {
    expect(letsGo(30, height, 1.2)).toBe(true)
  })
  it('puts a sheet back after a small pull, a tap or a pull taken back', () => {
    expect(letsGo(60, height, 0.1)).toBe(false)
    expect(letsGo(0, height, 0)).toBe(false)
    expect(letsGo(100, height, -1.2)).toBe(false)
  })
})
