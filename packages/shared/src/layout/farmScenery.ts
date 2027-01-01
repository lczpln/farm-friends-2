import { FOOTPRINT_HALF_SIZE_TILES } from '../constants/movement'
import { gardenOrigin } from './gardenLayout'
import { fenceLines, gardenSizes } from '../farming/gardenFence'
import { MAP_ID } from '../maps/mapIds'
import { cellsOfPiece } from '../wilds/growthGround'
import { keepsEveryPath, walksFromGate } from './gateWalks'
import type { PlacementFarm } from './placementFarm'
import { squareOf, takenGround } from './takenGround'

/**
 * On first opening a save from before the biome edges (#588), keep only the new scenery that fits.
 * The saved layout travels to visitors too. Never displace a farmer, a growing tree, a plot, or a building
 * and never let a suppressed rock reappear after its neighbouring object moves.
 */
export function protectFarmScenery(farm: PlacementFarm): void {
  const map = farm.wilds.map
  const { layout, location, tiles } = farm.doc
  if (!map || layout.hiddenScenery !== undefined) return
  const edge = map.pieces.filter((p) => p.scenery)
  if (!edge.length) return
  const before = { ...map, pieces: map.pieces.filter((p) => !p.scenery) }
  const taken = takenGround(farm, before, layout, { garden: 'first' })
  const takeSquare = (u: number, v: number) => taken.blockTiles(u, v, u + 1, v + 1)
  for (const [key, tile] of Object.entries(tiles)) {
    const [u, v] = key.split(',').map(Number)
    if (tile.tilled || tile.crop) takeSquare(u!, v!)
  }
  for (const { map: mapId, position } of layout.placed)
    if (mapId === MAP_ID.farm) takeSquare(Math.floor(position.x), Math.floor(position.y))
  if (farm.fieldOrigin) {
    const { u0, v0, u1, v1 } = fenceLines(gardenOrigin(layout, farm.fieldOrigin), gardenSizes().at(-1)!)
    taken.blockTiles(u0 - 1, v0 - 1, u1 + 1, v1 + 1)
  }
  if (location.mapId === MAP_ID.farm) {
    const half = FOOTPRINT_HALF_SIZE_TILES
    taken.blockTiles(
      Math.floor(location.x - half),
      Math.floor(location.y - half),
      Math.floor(location.x + half) + 1,
      Math.floor(location.y + half) + 1,
    )
  }
  layout.hiddenScenery = edge
    .filter((piece) => cellsOfPiece(piece).some(({ u, v }) => taken.isPolygonBlocked(squareOf(u, v))))
    .map((piece) => piece.id)
  if (!keepsEveryPath(farm, walksFromGate(farm, map, layout))) layout.hiddenScenery = edge.map((p) => p.id)
}
