import { canSpare } from '../social/theft'
import { grownMsAt, soilWaterOf, stageIndex, type GrowthSpeed } from '../farming/growth'
import { cropById } from '../items/catalogue'
import type { EpochMs, FarmTile } from '../player/PlayerDoc'
import type { PlotView } from './farmRoomProtocol'

/** What a plot looks like now, for players who see the farm without its doc (visitors). */
export function plotViewOf(tile: FarmTile, now: EpochMs, growth?: GrowthSpeed): PlotView {
  const sheet = tile.crop ? cropById(tile.crop.cropId) : undefined
  const stage =
    tile.crop && sheet ? (sheet.stages[stageIndex(grownMsAt(tile.crop, tile, sheet, now, growth), sheet)] ?? '') : ''
  const spare = tile.crop ? canSpare(tile.crop) : false
  const lucky = tile.crop?.lucky ?? false
  return { tilled: tile.tilled, water: soilWaterOf(tile, now), cropId: sheet?.id ?? '', stage, spare, lucky }
}
