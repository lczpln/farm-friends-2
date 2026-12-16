import { describe, expect, it } from 'vitest'
import { unlockRows } from './unlockRows'

const GAP = 144
const SPACING = 12

describe('unlock rows', () => {
  it('keeps narrow unlocks in one centred row, their middles a gap apart', () => {
    expect(unlockRows([100, 100], 600, GAP, SPACING)).toEqual([
      { x: -72, row: 0 },
      { x: 72, row: 0 },
    ])
  })

  it('moves wide tags apart so they never overlap', () => {
    const [a, b] = unlockRows([200, 200], 600, GAP, SPACING)
    expect(b!.x - a!.x).toBe(200 + SPACING)
  })

  it('starts a new row when the next tag does not fit the width', () => {
    // A phone at Nível 5: seed, energy and garden tags, each about 180 px, on 508 px.
    expect(unlockRows([180, 180, 180], 508, GAP, SPACING).map((p) => p.row)).toEqual([0, 0, 1])
    expect(unlockRows([180, 180, 180], 508, GAP, SPACING)[2]!.x).toBe(0)
  })
})
