import { expect, it } from 'vitest'
import { HORSE_NAME_NEAR_TILES, HORSE_NAME_STAYS_TILES } from '../constants/horses'
import { nearestNamed } from './nearestNamed'

const away = (tiles: Record<string, number>) => new Map(Object.entries(tiles))

it("shows the name of the nearest of other people's horses, never several, and none far away", () => {
  expect(nearestNamed(away({ nina: 3, zeca: 1.5, bia: 4 }), undefined)).toBe('zeca')
  expect(nearestNamed(away({ nina: HORSE_NAME_NEAR_TILES + 0.1 }), 'nina')).toBeUndefined()
})

it('keeps the one on show until another is well nearer', () => {
  const barely = 2 - HORSE_NAME_STAYS_TILES / 2
  expect(nearestNamed(away({ nina: 2, zeca: barely }), 'nina')).toBe('nina')
  expect(nearestNamed(away({ nina: 2, zeca: 2 - HORSE_NAME_STAYS_TILES * 1.5 }), 'nina')).toBe('zeca')
})
