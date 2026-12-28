import { describe, expect, it } from 'vitest'
import { clearOfCorner, fitUnlockStack, unlockRows } from './unlockRows'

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
    // Nível 5 on a 405 px phone: seed, bait, fishing spot, decoration, energy and garden.
    const rows = unlockRows([102, 162, 130, 250, 126, 136], 405 - 64, GAP, SPACING)
    expect(rows.map((p) => p.row)).toEqual([0, 0, 1, 2, 3, 3])
    expect(rows[3]!.x).toBe(0)
  })

  it('moves only the rows that reach the corner buttons aside, whole and never off the screen', () => {
    // Nível 5 on a 360 px screen: "Horta maior" lay over the microphone (left 305, top 676).
    const corner = { x: 305, y: 676 }
    const energy = { x: 108, bottom: 708, width: 126, row: 3 }
    const garden = { x: 253, bottom: 708, width: 136, row: 3 }
    const above = { x: 180, bottom: 608, width: 250, row: 2 }
    const shifts = clearOfCorner([above, energy, garden], corner, SPACING)
    expect(shifts).toEqual([0, 28, 28])
    expect(clearOfCorner([energy], corner, SPACING)).toEqual([0])
    const wide = { x: 170, bottom: 708, width: 300, row: 3 }
    expect(clearOfCorner([wide], corner, SPACING)).toEqual([20 - SPACING])
  })

  it('fits four rows even on a short phone without lowering the medal into the title', () => {
    const reserved = 166
    const rows = 390
    expect(fitUnlockStack(720, 202, 66, reserved, rows)).toEqual({ y: 164, scale: 1 })
    expect(fitUnlockStack(720, 202, 66, reserved, 90)).toEqual({ y: 202, scale: 1 })
    const { y, scale } = fitUnlockStack(548, 153, 66, reserved, rows)
    expect(y).toBe(66)
    expect(y + reserved + rows * scale).toBeLessThanOrEqual(548)
  })
})
