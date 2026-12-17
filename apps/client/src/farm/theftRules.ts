import { cropById, theftsLeft, type FarmRoomView, type PlayerDoc, type PlotView } from '@ff2/shared'

type PlotMap = { get(key: string): PlotView | undefined }

/**
 * Whether a visitor may offer 'Pegar' on the plot (u, v) of the farm they visit (#191): a ripe crop that can spare a
 * unit, an owner friends may take from today, and thefts left in the visitor's own day. The server checks it all again.
 */
export function canTakeFrom(
  view: Partial<Pick<FarmRoomView, 'robbable'>> & { plots?: PlotMap },
  u: number,
  v: number,
  own: PlayerDoc,
  now: number,
): boolean {
  const plot = view.plots?.get(`${u},${v}`)
  if (!view.robbable || !plot?.spare || !plot.cropId) return false
  const stages = cropById(plot.cropId)?.stages
  return stages !== undefined && plot.stage === stages[stages.length - 1] && theftsLeft(own, now) > 0
}
