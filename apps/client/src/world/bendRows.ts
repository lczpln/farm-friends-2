import { WIND_BEND_CURVE } from '../constants/motion'

/** A band of a bent plant's rows: `from` and `to` art px above its foot, moved `shift` whole art px to the right. */
export interface BentBand {
  from: number
  to: number
  shift: number
}

/**
 * How a plant bends whose top goes `reach` art px to the right (negative: to the left): what is under `stillTo` stays
 * (a pot, a trunk) and from there up each row goes further, up to `top`. Rows move by whole art px, so the drawing keeps
 * its pixels; those that move alike make one band. Fills `bands` from the ground up and returns how many it used, so a
 * field of plants costs no memory a frame.
 */
export function bendRows(reach: number, stillTo: number, top: number, bands: BentBand[]): number {
  const steps = Math.round(Math.abs(reach))
  const supple = top - stillTo
  let used = 0
  let from = -Infinity
  for (let step = 0; step <= steps; step++) {
    // The row where the bend rounds up to the next whole px.
    const share = Math.min(1, ((step + 0.5) / Math.abs(reach)) ** (1 / WIND_BEND_CURVE))
    const to = step === steps ? Infinity : Math.round(stillTo + supple * share)
    const band = (bands[used] ??= { from: 0, to: 0, shift: 0 })
    band.from = from
    band.to = to
    band.shift = reach < 0 ? 0 - step : step
    from = to
    used++
  }
  return used
}
