import { expect, it } from 'vitest'
import { VillageBell } from './villageBell'

it('rings in each occupied village at 05:00 Brasília, only once and only with the tower', () => {
  const dawn = Date.UTC(2026, 11, 20, 8)
  const ruined = new VillageBell(dawn - 100)
  expect(ruined.rings(dawn, 74_999)).toBe(false)
  expect(ruined.rings(dawn + 1, 75_000)).toBe(false)
  const restored = new VillageBell(dawn - 100)
  expect(restored.rings(dawn - 1, 75_000)).toBe(false)
  expect(restored.rings(dawn, 75_000)).toBe(true)
  expect(restored.rings(dawn + 100, 75_000)).toBe(false)
  expect(new VillageBell(dawn).rings(dawn + 1000, 175_000)).toBe(false)
  expect(restored.rings(dawn + 24 * 3600_000, 175_000)).toBe(true)
})
