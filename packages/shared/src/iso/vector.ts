/** A mutable 2D point, reused to avoid allocation in per-frame code. */
export interface Vec2 {
  x: number
  y: number
}

export function vec2(x = 0, y = 0): Vec2 {
  return { x, y }
}
