import { vec2 } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { nearestJob } from './nearestJob'

describe('nearestJob', () => {
  it('picks the marked cell nearest to the farmer, so the work goes nearest first', () => {
    const jobs = [
      { u: 10, v: 10 },
      { u: 3, v: 4 },
      { u: 6, v: 6 },
    ]
    expect(nearestJob(jobs, vec2(3.5, 3.5))).toBe(1)
    expect(nearestJob(jobs, vec2(7, 7))).toBe(2)
    expect(nearestJob([], vec2(0, 0))).toBe(-1)
  })
})
