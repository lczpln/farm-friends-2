/** How the loading hen moves: walking or hurrying after the straw's edge, or pecking at it. */
export interface HenGait {
  /** Her walk, in px per second: about what her stride covers, so the feet don't slide. */
  walkPxPerSecond: number
  /** Far behind, she hurries: this share of the gap per second, at most `maxHurry` times her walk. */
  catchUpPerSecond: number
  maxHurry: number
  /** Closer than this she stops and pecks. */
  arrivePx: number
}

/** Where the hen is and what she is doing; `hurry` is her speed over her walk (her walk cycle plays that much faster). */
export interface HenPace {
  x: number
  walking: boolean
  hurry: number
}

const MS_PER_SECOND = 1000

/** One step of the hen toward `targetX`. She only walks forward: the bar never empties. */
export function stepHen(x: number, targetX: number, deltaMs: number, gait: HenGait): HenPace {
  const gap = targetX - x
  if (gap <= gait.arrivePx) return { x, walking: false, hurry: 1 }
  const hurry = Math.min(gait.maxHurry, Math.max(1, (gap * gait.catchUpPerSecond) / gait.walkPxPerSecond))
  const stride = (gait.walkPxPerSecond * hurry * deltaMs) / MS_PER_SECOND
  return { x: Math.min(targetX, x + stride), walking: true, hurry }
}
