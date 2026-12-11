import { describe, expect, it } from 'vitest'
import { SOUND_LEVELS } from '../../constants/audio'
import { volumeLevelAt } from './volumeLevel'

describe('volume slot', () => {
  it('lights the touched segment and those before it', () => {
    expect(volumeLevelAt(0.01, SOUND_LEVELS, false)).toBe(1)
    expect(volumeLevelAt(0.5, 0, true)).toBe(Math.ceil(SOUND_LEVELS / 2))
    expect(volumeLevelAt(1.2, 0, false)).toBe(SOUND_LEVELS)
    expect(volumeLevelAt(-0.3, 2, false)).toBe(0)
  })

  it('turns the top lit segment off on a tap, never on a drag', () => {
    expect(volumeLevelAt(0.1, 1, true)).toBe(0)
    expect(volumeLevelAt(0.1, 1, false)).toBe(1)
  })
})
