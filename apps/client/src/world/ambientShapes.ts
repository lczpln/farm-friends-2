/**
 * The pure timing and paths of the air's small life (beauty pass step 3): how golden the hour is for sun dust, where
 * a firefly wanders and how bright its blink is. Free of Phaser so tests can read them.
 */

/** A golden hour: fades in from `from`, full at `peak`, gone at `to` (Brasília minutes). */
export interface GoldenWindow {
  from: number
  peak: number
  to: number
}

/** How golden `minute` is (0..1): the strongest of the windows it falls in. */
export function goldenShare(minute: number, windows: readonly GoldenWindow[]): number {
  let share = 0
  for (const { from, peak, to } of windows) {
    if (minute <= from || minute >= to) continue
    share = Math.max(share, minute < peak ? (minute - from) / (peak - from) : (to - minute) / (to - peak))
  }
  return share
}

/**
 * A firefly's offset from its spot at `ms` (world px): two slow sways at unrelated rates, so its loop never reads as a
 * circle. `phase` in [0, 1) sets each one apart.
 */
export function fireflyOffset(
  ms: number,
  phase: number,
  wander: { x: number; y: number },
  wanderMs: number,
): { x: number; y: number } {
  const turn = ((ms / wanderMs + phase) % 1) * Math.PI * 2
  return {
    x: wander.x * (0.7 * Math.sin(turn) + 0.3 * Math.sin(turn * 3 + phase * 5)),
    y: wander.y * (0.6 * Math.sin(turn * 2 + phase * 7) + 0.4 * Math.cos(turn * 5)),
  }
}

/** A firefly's brightness at `ms` (0..1): a soft rise and fall in the lit share of each blink, dark the rest. */
export function fireflyGlow(ms: number, phase: number, blinkMs: number, litShare: number): number {
  const within = (ms / blinkMs + phase) % 1
  return within < litShare ? Math.sin((within / litShare) * Math.PI) : 0
}

/**
 * The firefly picture's alpha at pixel (x, y) of a `size` square: a solid 2x2 heart, a bright cross round it and a
 * dithered halo, so the speck reads at phone size without blurring.
 */
export function fireflyShape(x: number, y: number, size: number): number {
  const middle = (size - 1) / 2
  const dx = Math.abs(x - middle)
  const dy = Math.abs(y - middle)
  if (dx <= 0.5 && dy <= 0.5) return 1
  if (Math.min(dx, dy) <= 0.5 && Math.max(dx, dy) <= 1.5) return 0.7
  const ring = Math.hypot(dx, dy)
  if (ring <= 2.5) return 0.35
  return ring <= 4 && (x + y) % 2 === 0 ? 0.18 : 0
}
