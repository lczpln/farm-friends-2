import { describe, expect, it } from 'vitest'
import { batTint } from './batLight'

const channels = (tint: number) => ({ r: tint >> 16, g: (tint >> 8) & 0xff, b: tint & 0xff })
const DARK = { r: 0.44, g: 0.34, b: 0.33 }
const BY_THE_TORCH = { r: 1.7, g: 1.05, b: 0.65 }

describe('the light on a bat', () => {
  it('is dim in the dark and warm by a torch, without turning the lilac wings salmon', () => {
    const dark = channels(batTint(DARK, false))
    const lit = channels(batTint(BY_THE_TORCH, false))
    expect(lit.g).toBeGreaterThan(dark.g * 1.5)
    expect(lit.r).toBeGreaterThan(lit.b)
    // The wings are drawn (133, 107, 141): their blue must stay over their green.
    expect(lit.b * 141).toBeGreaterThan(lit.g * 107)
  })

  it('never burns out: right in the flame it is no brighter than a little way off, and the white one takes less', () => {
    const near = batTint(BY_THE_TORCH, false)
    const inTheFlame = { r: BY_THE_TORCH.r * 2, g: BY_THE_TORCH.g * 2, b: BY_THE_TORCH.b * 2 }
    expect(batTint(inTheFlame, false)).toBe(near)
    expect(channels(batTint(BY_THE_TORCH, true)).g).toBeLessThan(channels(near).g)
  })
})
