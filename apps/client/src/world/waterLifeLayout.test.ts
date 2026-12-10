import { describe, expect, it } from 'vitest'
import { layoutWaterLife, WATER_GLINT, type WaterGround } from './waterLifeLayout'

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

  it('gives every deep cell its glints, each on its own cell and never off the water', () => {
    const { glints } = layoutWaterLife(pool, 'agua')
    const inDeep = glints.filter((glint) => Math.floor(glint.u) === 2 && Math.floor(glint.v) === 2)
    expect(inDeep).toHaveLength(WATER_GLINT.deepCount)
    for (const glint of glints) expect(pool.terrainOf(Math.floor(glint.u), Math.floor(glint.v))).toBe('agua')
  })

  it('lays the same glints every time', () => {
    expect(layoutWaterLife(pool, 'agua')).toEqual(layoutWaterLife(pool, 'agua'))
  })

  it('has nothing to play on a farm without water', () => {
    expect(layoutWaterLife(groundOf(['...', '...']), 'agua')).toEqual({ glints: [], deep: [] })
  })
})
