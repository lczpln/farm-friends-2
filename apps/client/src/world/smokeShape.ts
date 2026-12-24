import { CHIMNEY_SMOKE as SMOKE } from '../constants/ambient'

/** A puff is four overlapping rounds: where each sits and how big it is, in puff radii. */
const LOBES: readonly (readonly [x: number, y: number, radius: number])[] = [
  [-0.42, 0.16, 0.66],
  [0.44, 0.02, 0.6],
  [0.02, -0.38, 0.62],
  [0.05, 0.3, 0.55],
]
/** How far towards the light (upper left) a pixel must be to be lit, and away from it to be shaded, in puff radii. */
const LIT_FROM = 0.3
const SHADED_FROM = -0.45

/**
 * Paints one frame of the smoke loop, oldest puff first, so each pixel ends up with its youngest puff's colour and
 * opacity (0..1) whatever was painted there before.
 */
export function paintSmoke(frame: number, paint: (x: number, y: number, colour: number, alpha: number) => void): void {
  for (let puff = SMOKE.puffs - 1; puff >= 0; puff--) {
    // Every puff takes the next one's place as the loop ends, so it never jumps.
    paintPuff((puff + frame / SMOKE.frames) / SMOKE.puffs, paint)
  }
}

function paintPuff(age: number, paint: (x: number, y: number, colour: number, alpha: number) => void): void {
  const radius = SMOKE.radius + SMOKE.growth * Math.pow(age, 0.8)
  const winding = Math.sin(age * 7) * SMOKE.winding * (0.3 + age)
  const centreX = Math.round(SMOKE.mouth.x + SMOKE.drift * age * age + winding)
  const centreY = Math.round(SMOKE.mouth.y - SMOKE.rise * age)
  const alpha = SMOKE.alphas[Math.min(SMOKE.alphas.length - 1, Math.floor(age * SMOKE.alphas.length))]!
  const reach = Math.ceil(radius * 1.2)
  for (let y = -reach; y <= reach; y++) {
    for (let x = -reach; x <= reach; x++) {
      if (!LOBES.some(([u, v, size]) => Math.hypot(x - u * radius, y - v * radius) <= size * radius)) continue
      const towardLight = (-x * 0.5 - y) / radius
      const { light, body, shade } = SMOKE.tones
      paint(centreX + x, centreY + y, towardLight > LIT_FROM ? light : towardLight < SHADED_FROM ? shade : body, alpha)
    }
  }
}
