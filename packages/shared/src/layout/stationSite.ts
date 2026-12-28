import { REPAIR_ID } from '../constants/repairs'
import type { Vec2 } from '../iso/vector'
import { repairOfFrame } from '../repairs/repairPieces'
import { pieceOf, snappedPosition } from './layout'
import { checkPlacement, type PlacementFarm } from './placement'

/** A cell is tried by its middle. */
const CELL_MIDDLE = 0.5

/**
 * Makes room for a weather station just ordered (its job is in the doc). The place the map keeps for it is free ground
 * until then, so a tree, a fence or a decoration may stand there: the station then goes to the nearest spot where the
 * owner could move it themselves. With no such spot on the whole farm it stays at its own place.
 */
export function findStationSite(farm: PlacementFarm): void {
  const { map } = farm.wilds
  const { layout } = farm.doc
  const drawn = map?.pieces.find((piece) => repairOfFrame(piece.piece) === REPAIR_ID.estacao)
  if (!map || !drawn) return
  const ref = { map: drawn.id }
  const site = pieceOf(map, layout, ref)!
  if (checkPlacement(farm, ref, site.position) === null) return
  const away = (at: Vec2) => Math.hypot(at.x - site.position.x, at.y - site.position.y)
  const spots: Vec2[] = []
  for (let v = 0; v < map.heightTiles; v++) {
    for (let u = 0; u < map.widthTiles; u++) {
      spots.push(snappedPosition(site, { x: u + CELL_MIDDLE, y: v + CELL_MIDDLE }, map))
    }
  }
  spots.sort((a, b) => away(a) - away(b))
  const free = spots.find((spot) => checkPlacement(farm, ref, spot) === null)
  if (free) layout.moved[drawn.id] = free
}
