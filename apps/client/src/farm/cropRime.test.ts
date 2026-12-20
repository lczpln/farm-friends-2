import { describe, expect, it } from 'vitest'
import { leafIce } from './cropRime'

describe('frost on crops', () => {
  it('catches on upper leaves without whitening the outline, fruit or transparent pixels', () => {
    const pixels = new Uint8ClampedArray([104, 150, 52, 255, 40, 38, 12, 255, 210, 98, 21, 255, 91, 164, 72, 0])
    leafIce(pixels, 4)
    expect([pixels[3], pixels[7], pixels[11], pixels[15]]).toEqual([255, 0, 0, 0])
  })

  it('uses the source silhouette, so a dark outline above a leaf still occludes inner crystals', () => {
    const pixels = new Uint8ClampedArray([27, 16, 9, 255, 58, 122, 55, 255, 58, 122, 55, 255, 58, 122, 55, 255])
    leafIce(pixels, 1)
    expect([pixels[3], pixels[7], pixels[11], pixels[15]]).toEqual([0, 255, 255, 0])
  })
})
