import { describe, expect, it } from 'vitest'
import { ToolAreas } from './ToolAreas'

describe('ToolAreas (#401)', () => {
  it('cycles the shapes the tier unlocks, then back to one plot', () => {
    const areas = new ToolAreas()
    expect(areas.hasChoice(0)).toBe(false)
    expect(areas.cycle('enxada', 2)).toBe('line')
    expect(areas.cycle('enxada', 2)).toBe('cross')
    expect(areas.cycle('enxada', 2)).toBe('one')
  })

  it('keeps the pick per tool, never past the tier', () => {
    const areas = new ToolAreas()
    areas.pick('enxada', 3, 'square')
    expect(areas.current('enxada', 3)).toBe('square')
    expect(areas.current('regador', 3)).toBe('one')
    expect(areas.current('enxada', 1)).toBe('one')
    expect(areas.pick('regador', 1, 'cross')).toBe(false)
  })

  it('offers the next locked shape with the Nível of its forge tier', () => {
    const areas = new ToolAreas()
    expect(areas.choices('regador', 1)).toEqual([
      { shape: 'one' },
      { shape: 'line' },
      { shape: 'cross', lockedUntil: 16 },
    ])
    expect(areas.choices('enxada', 3).at(-1)).toEqual({ shape: 'block', lockedUntil: 47 })
    expect(areas.choices('enxada', 4).every((c) => c.lockedUntil === undefined)).toBe(true)
  })
})
