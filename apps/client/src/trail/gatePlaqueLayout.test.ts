import { describe, expect, it } from 'vitest'
import { gatePlaqueLayout, pointPlate } from './gatePlaqueLayout'

const SPRIG = 32

describe('gate plaque layout (#639)', () => {
  it.each([
    ['a long farm name over a short owner', 180, 24],
    ['a short farm name over a long owner', 30, 140],
  ])('keeps both names clear of the medallion for %s', (_, farm, owner) => {
    const { plank, medallion, plate, slide, extent } = gatePlaqueLayout(farm, owner, SPRIG)
    const medallionEnd = medallion.x + medallion.radius
    expect(-farm / 2).toBeGreaterThan(medallionEnd)
    expect(farm / 2).toBeLessThan(plank.left + plank.width)
    expect(-slide - plate.width / 2).toBeGreaterThan(medallionEnd)
    expect(slide + plate.width / 2).toBeLessThan(plank.left + plank.width)
    // The box other plaques stack clear of holds the medallion, the plank and the sprig.
    expect(-extent.left).toBeLessThanOrEqual(medallion.x - medallion.radius)
    expect(extent.right).toBeGreaterThanOrEqual(plank.left + plank.width)
    expect(-extent.up).toBeLessThanOrEqual(medallion.y - medallion.radius)
    expect(-extent.up).toBeLessThan(plank.top)
  })

  it('slides the plate, then the tail, toward a mailbox the held plaque is off', () => {
    const layout = { slide: 20, tailSlide: 10 }
    expect(pointPlate(layout, 0)).toEqual({ plate: 0, tail: 0 })
    expect(pointPlate(layout, -15)).toEqual({ plate: -15, tail: 0 })
    expect(pointPlate(layout, 26)).toEqual({ plate: 20, tail: 6 })
    expect(pointPlate(layout, -90)).toEqual({ plate: -20, tail: -10 })
  })
})
