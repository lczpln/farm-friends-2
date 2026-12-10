/** 4x4 ordered (Bayer) dither thresholds, 0..1: the classic pixel-art way to blend two flat tones. */
const BAYER_4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((step) => (step + 0.5) / 16)

/**
 * A smooth share (0..1) at pixel (x, y) cut into `bands` flat steps, dithered where two steps meet (`ditherShare` of a
 * step wide), so soft light and shade read as drawn pixel art rather than an airbrush.
 */
export function bandedShare(share: number, x: number, y: number, bands: number, ditherShare: number): number {
  const threshold = BAYER_4[(Math.abs(Math.round(y)) % 4) * 4 + (Math.abs(Math.round(x)) % 4)]!
  const band = Math.floor(share * bands + (threshold - 0.5) * ditherShare + 0.5)
  return Math.min(bands, Math.max(0, band)) / bands
}
