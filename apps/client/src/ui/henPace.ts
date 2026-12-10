/** How the loading hen moves: walking or hurrying after the straw's edge, or pecking at it. */
export interface HenGait {
  /** Her walk, in px per second: about what her stride covers, so the feet don't slide. */
  walkPxPerSecond: number
  /**
   * Behind the edge she closes this share of the gap per second, however far it is, so she keeps up with the bar's
   * progress (a fast load fills it in a blink).
   */
  catchUpPerSecond: number
  /** Her cycle plays at most this many times faster than her walk; beyond it her feet slide a little. */
  maxHurry: number
  /** Closer than this she stops and pecks. */
  arrivePx: number
}

/** Where the hen is and what she is doing; `hurry` is how much faster than her walk her cycle plays. */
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
  const speed = Math.max(gait.walkPxPerSecond, gap * gait.catchUpPerSecond)
  const hurry = Math.min(gait.maxHurry, speed / gait.walkPxPerSecond)
  const stride = (speed * deltaMs) / MS_PER_SECOND
  return { x: Math.min(targetX, x + stride), walking: true, hurry }
}
