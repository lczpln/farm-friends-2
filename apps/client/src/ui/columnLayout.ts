/**
 * Lays boxes of the given heights one under the other, `gap` apart, centred between `top` and `bottom`. A stack
 * taller than the room starts at `top` (it then runs past `bottom`; callers check with `stackHeight`). Returns each
 * box's top, on whole pixels.
 */
export function stackTops(heights: readonly number[], gap: number, top: number, bottom: number): number[] {
  const free = bottom - top - stackHeight(heights, gap)
  let y = top + Math.max(0, Math.floor(free / 2))
  return heights.map((height) => {
    const at = y
    y += height + gap
    return at
  })
}

/** The height of boxes laid one under the other, `gap` apart. */
export function stackHeight(heights: readonly number[], gap: number): number {
  if (heights.length === 0) return 0
  return heights.reduce((sum, height) => sum + height, 0) + gap * (heights.length - 1)
}
