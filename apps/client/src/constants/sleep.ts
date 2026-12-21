import { atDensity } from '@ff2/shared'

export const SLEEP_DIM = 0.8
export const SLEEP_DIM_MS = 400
export const BLANKET_BREATH_MS = 2400

/** Art pixels from the mat pivot, scaled with the room. One mark rises per breath, with two following it. */
export const SLEEP_MARK = {
  icon: 'zzz',
  count: 3,
  pillowX: atDensity(-10),
  pillowY: atDensity(-16),
  rise: atDensity(25),
  drift: atDensity(20),
  sway: atDensity(1),
  startScale: 0.7,
  endScale: 1.1,
  fadeIn: 0.1,
  fadeOut: 0.4,
}
