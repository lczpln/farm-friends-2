import { atDensity, type Vec2 } from '@ff2/shared'
import { type BAT_PATHS, ROOST } from '../constants/mineBats'

type Path = (typeof BAT_PATHS)[number]

/** One local encounter per visit. The number of perches varies by floor within the band. */
export function batCount(floor: number): number {
  if (floor < ROOST.firstFloor) return 0
  if (floor < ROOST.groupFloor) return 1
  if (floor < ROOST.flockFloor) return 2 + ((floor - ROOST.groupFloor) % 2)
  return 4 + ((floor - ROOST.flockFloor) % 3)
}

export function stirsRoost(tile: Vec2, radius: number): boolean {
  return Math.hypot(tile.x - ROOST.tile.x, tile.y - ROOST.tile.y) <= radius
}

const releaseMs = ROOST.release.length * ROOST.releaseFrameMs
const takeoffMs = ROOST.alertMs + releaseMs

/** Relative to the ridge. Fold and darken as the bat crosses into the crevice. */
export function batPose(path: Path, elapsed: number) {
  const t = elapsed - path.delay
  const release = Math.max(0, t - ROOST.alertMs)
  const x = atDensity(path.x)
  const y = atDensity(path.y)
  if (t < takeoffMs) {
    const frame =
      t < 0
        ? ROOST.sleepFrame
        : t < ROOST.alertMs
          ? ROOST.alertFrame
          : ROOST.release[Math.floor(release / ROOST.releaseFrameMs)]!
    const fall = (release / releaseMs) ** 2
    return { x, y: y + ROOST.fall * fall, frame, angle: -10 * fall, scale: 1, alpha: 1, overFloor: 0 }
  }
  const air = t - takeoffMs
  const u = air / path.flight
  if (u >= 1) return null
  const beat = air / path.beat
  const phase = Math.PI * u
  const arc = Math.sin(phase)
  const bank = Math.sin(phase * 2)
  const close = Math.max(0, (u - ROOST.foldAt) / (1 - ROOST.foldAt))
  const across = u * u * (3 - 2 * u)
  const frame = close > 0 ? 'dobra' : ROOST.beat[Math.floor(beat) % ROOST.beat.length]!
  return {
    x: x + (atDensity(path.endX) - x) * across - atDensity(path.reach) * arc + atDensity(14) * bank * arc,
    y:
      (y + ROOST.fall) * (1 - across) +
      atDensity(path.endY) * across +
      atDensity(path.dive) * arc +
      atDensity(10) * Math.sin(phase * 4) * arc +
      ROOST.flutter * Math.sin((beat * 2 * Math.PI) / ROOST.beat.length),
    angle: -12 * Math.cos(phase) - 10 * bank,
    frame,
    scale: 1 + arc * 0.17 - close * 0.75,
    alpha: 1 - close,
    overFloor: Math.min(1, arc * 3),
  }
}
