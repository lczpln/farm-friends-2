import { BIOME_SIGN } from '../constants/trail'

/**
 * Where the biome sign is at a moment of its show: its height (0 hanging in place, -1 above the screen) and how far it
 * has swung sideways (art px at density 1).
 */
export interface BiomeSignPose {
  height: number
  swing: number
  alpha: number
}

const ease = (t: number): number => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2)

/**
 * The sign's pose at `share` (0 to 1) of its show, between the keyframes of `BIOME_SIGN.keys` (eased in and out, so
 * it drops with a jolt and swings like a weight). With reduced motion it hangs still and only fades in and out.
 */
export function biomeSignPose(share: number, reducedMotion: boolean): BiomeSignPose {
  const t = Math.min(1, Math.max(0, share))
  if (reducedMotion) {
    const alpha =
      t < BIOME_SIGN.fadeIn ? t / BIOME_SIGN.fadeIn : t > BIOME_SIGN.fadeOut ? (1 - t) / (1 - BIOME_SIGN.fadeOut) : 1
    return { height: 0, swing: 0, alpha }
  }
  const keys = BIOME_SIGN.keys
  let index = keys.findIndex(([at]) => at > t)
  if (index === -1) index = keys.length - 1
  const [t0, h0, s0] = keys[Math.max(0, index - 1)]!
  const [t1, h1, s1] = keys[index]!
  const span = t1 - t0
  const k = span > 0 ? ease((t - t0) / span) : 1
  return { height: h0 + (h1 - h0) * k, swing: s0 + (s1 - s0) * k, alpha: 1 }
}
