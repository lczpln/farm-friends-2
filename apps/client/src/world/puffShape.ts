import type { PuffLook } from '../constants/ambient'

type Paint = (x: number, y: number, colour: number, alpha: number) => void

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
 * Paints one frame of the loop, oldest puff first, so each pixel ends up with its youngest puff's colour and opacity
 * (0..1) whatever was painted there before.
 */
export function paintPuffs(look: PuffLook, frame: number, paint: Paint): void {
  for (let puff = look.puffs - 1; puff >= 0; puff--) {
    // Every puff takes the next one's place as the loop ends, so it never jumps.
    paintPuff(look, (puff + frame / look.frames) / look.puffs, paint)
  }
}

function paintPuff(look: PuffLook, age: number, paint: Paint): void {
  const { mouth, alphas } = look
  const radius = look.radius + look.growth * Math.pow(age, 0.8)
  const winding = Math.sin(age * 7) * look.winding * (0.3 + age)
  const centreX = Math.round(mouth.x + look.drift * age * age + winding)
  const centreY = Math.round(mouth.y - look.rise * age)
  const alpha = alphas[Math.min(alphas.length - 1, Math.floor(age * alphas.length))]!
  const reach = Math.ceil(radius * 1.2)
  for (let y = -reach; y <= reach; y++) {
    for (let x = -reach; x <= reach; x++) {
      if (!LOBES.some(([u, v, size]) => Math.hypot(x - u * radius, y - v * radius) <= size * radius)) continue
      const towardLight = (-x * 0.5 - y) / radius
      const { light, body, shade } = look.tones
      paint(centreX + x, centreY + y, towardLight > LIT_FROM ? light : towardLight < SHADED_FROM ? shade : body, alpha)
    }
  }
}
