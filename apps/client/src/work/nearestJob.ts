import type { Vec2 } from '@ff2/shared'

/** A cell (whole tiles) waiting to be worked. */
export interface Job {
  u: number
  v: number
}

const CELL_CENTRE = 0.5

/** The index of the job whose cell centre is nearest to a ground point (tiles); -1 when there is none. */
export function nearestJob(jobs: readonly Job[], from: Vec2): number {
  let best = -1
  let bestDistance = Infinity
  jobs.forEach((job, index) => {
    const distance = Math.hypot(job.u + CELL_CENTRE - from.x, job.v + CELL_CENTRE - from.y)
    if (distance < bestDistance) {
      best = index
      bestDistance = distance
    }
  })
  return best
}
