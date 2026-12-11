import { describe, expect, it } from 'vitest'
import { SUN_RAYS } from '../../constants/levelUp'
import { ditherLevel, rayLight, rayTone } from './rayMath'

const PETAL_MIDDLE = (SUN_RAYS.inner + SUN_RAYS.radius) / 2
const PERIOD = (Math.PI * 2) / SUN_RAYS.count

describe('sunflower rays', () => {
  it('lights a petal fully in its middle and nothing between two petals or past the tips', () => {
    const middleOfPetal = PERIOD / 2
    expect(rayLight(PETAL_MIDDLE, middleOfPetal, 0)).toBe(1)
    expect(rayLight(PETAL_MIDDLE, 0, 0)).toBe(0)
    expect(rayLight(SUN_RAYS.radius, middleOfPetal, 0)).toBe(0)
  })

  it('softens the petal edge over a few pixels instead of cutting it', () => {
    const middleOfPetal = PERIOD / 2
    const edges: number[] = []
    for (let px = 0; px <= SUN_RAYS.halfWidth + SUN_RAYS.soft; px++) {
      edges.push(rayLight(PETAL_MIDDLE, middleOfPetal + px / PETAL_MIDDLE, 0))
    }
    const between = edges.filter((light) => light > 0.05 && light < 0.95)
    expect(between.length).toBeGreaterThanOrEqual(2)
  })

  it('fills the petal solid and fades only its last pixels', () => {
    const middleOfPetal = PERIOD / 2
    expect(rayLight(PETAL_MIDDLE, middleOfPetal, 0)).toBe(1)
    expect(rayLight(SUN_RAYS.radius - 1, middleOfPetal, 0)).toBeLessThan(1)
  })

  it('rounds the petal off towards its tip', () => {
    const middleOfPetal = PERIOD / 2
    const across = (distance: number) => rayLight(distance, middleOfPetal + 6 / distance, 0)
    expect(across(SUN_RAYS.radius - 2)).toBeLessThan(across(PETAL_MIDDLE))
  })

  it('turns with the flower and alternates two tones', () => {
    expect(rayLight(PETAL_MIDDLE, PERIOD / 2 + 0.2, 0.2)).toBeCloseTo(rayLight(PETAL_MIDDLE, PERIOD / 2, 0))
    expect(rayTone(PERIOD / 2, 0)).not.toBe(rayTone(PERIOD * 1.5, 0))
  })

  it('dithers a half light into a mix of levels and keeps full and none whole', () => {
    const levels = new Set<number>()
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) levels.add(ditherLevel(0.5 / SUN_RAYS.levels + 0.25, x, y))
    expect(levels.size).toBe(2)
    expect(ditherLevel(0, 3, 1)).toBe(0)
    expect(ditherLevel(1, 2, 2)).toBe(SUN_RAYS.levels)
  })
})
