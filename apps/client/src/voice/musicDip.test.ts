import { SECOND_MS } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { VOICE_MUSIC_DIP } from '../constants/voice'
import { nextMusicShare } from './musicDip'

const { share, fromVolume } = VOICE_MUSIC_DIP

describe('nextMusicShare', () => {
  it('slides down to the dip while someone near speaks and back to full after', () => {
    const first = nextMusicShare(1, 1, 100)
    expect(first).toBeLessThan(1)
    expect(first).toBeGreaterThan(share)
    expect(nextMusicShare(first, 1, SECOND_MS)).toBe(share)
    expect(nextMusicShare(share, 0, SECOND_MS)).toBe(1)
  })

  it('leaves the music alone for a far whisper', () => {
    expect(nextMusicShare(1, fromVolume / 2, SECOND_MS)).toBe(1)
  })
})
