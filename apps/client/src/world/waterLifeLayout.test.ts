import { describe, expect, it } from 'vitest'
import { flowAt, layoutWaterLife, type WaterGround } from './waterLifeLayout'

/** A ground drawn as text: `~` water, `.` grass. */
function groundOf(rows: string[]): WaterGround {
  return {
    width: rows[0]!.length,
    height: rows.length,
    terrainOf: (u, v) => (rows[v]?.[u] === '~' ? 'agua' : rows[v]?.[u] === '.' ? 'grama' : undefined),
  }
}

describe('water life layout', () => {
  const pool = groundOf(['.....', '.~~~.', '.~~~.', '.~~~.', '.....'])

  it('finds the deep cells, whose eight neighbours are all water', () => {
    expect(layoutWaterLife(pool, 'agua').deep).toEqual([{ u: 2, v: 2 }])
  })

  it('glints only on the bank facing the sun, leaving the middle calm, and never off the water', () => {
    const { glints } = layoutWaterLife(pool, 'agua')
    expect(glints.length).toBeGreaterThan(0)
    for (const glint of glints) {
      const u = Math.floor(glint.u)
      const v = Math.floor(glint.v)
      expect(pool.terrainOf(u, v)).toBe('agua')
      expect(pool.terrainOf(u - 1, v) !== 'agua' || pool.terrainOf(u, v - 1) !== 'agua').toBe(true)
    }
  })

  it('runs the current along the dry side, flat where the bank turns', () => {
    const isWater = (u: number, v: number) => pool.terrainOf(u, v) === 'agua'
    expect(flowAt(isWater, 1, 2)).toBe('v')
    expect(flowAt(isWater, 2, 1)).toBe('u')
    expect(flowAt(isWater, 1, 1)).toBe('flat')
  })

  it('lays the same glints every time', () => {
    expect(layoutWaterLife(pool, 'agua')).toEqual(layoutWaterLife(pool, 'agua'))
  })

  it('has nothing to play on a farm without water', () => {
    expect(layoutWaterLife(groundOf(['...', '...']), 'agua')).toEqual({ glints: [], deep: [] })
  })
})
