import { describe, expect, it } from 'vitest'
import { listRows } from './listRows'

describe('listRows', () => {
  it('fills the paper: what is left under the last row never holds another one', () => {
    for (let room = 50; room <= 800; room += 7) {
      const { visible, height } = listRows(room, 50)
      expect(height).toBeGreaterThanOrEqual(50)
      expect(room - visible * height).toBeLessThan(visible)
      expect(room - visible * height).toBeGreaterThanOrEqual(0)
    }
  })

  it('shows one row on a paper shorter than a row', () => {
    expect(listRows(30, 50).visible).toBe(1)
  })
})
