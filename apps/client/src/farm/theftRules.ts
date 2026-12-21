import { MAP_ID, INTERIOR_MAP, cropById, type PlotView, type TheftNote } from '@ff2/shared'

type PlotMap = { get(key: string): PlotView | undefined }

/**
 * Whether a visitor may offer 'Pegar' on the plot (u, v) of the farm they visit (#191): an eligible ripe crop, even during level protection or cooldown so tapping explains the refusal. The server checks it all again.
 */
export function canTakeFrom(view: { plots?: PlotMap }, u: number, v: number): boolean {
  const plot = view.plots?.get(`${u},${v}`)
  if (!plot?.spare || !plot.cropId) return false
  const stages = cropById(plot.cropId)?.stages
  return stages !== undefined && plot.stage === stages[stages.length - 1]
}

/** Skip legacy attempts before deciding whether to open a note or continue to the forge delivery. */
export function theftLosses(lines: readonly TheftNote[]) {
  return lines.filter((line) => !line.attempt)
}

/** The yard and interiors share a socket but their tile coordinates are unrelated. */
export function sameTheftArea(local: string | null, event: string | undefined) {
  return (
    (local === MAP_ID.farm ||
      local === INTERIOR_MAP.estufa ||
      local === INTERIOR_MAP.coop ||
      local === INTERIOR_MAP.barn) &&
    local === event
  )
}
