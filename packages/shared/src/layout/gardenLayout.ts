import { bicaAtLevel } from '../repairs/repairPieces'
import { pieceAt } from '../wilds/wildCollision'
import { ZONE_KIND } from '../constants/reach'
import { fieldZoneOrigin, GARDEN_MARGIN_CELLS, type FieldOrigin } from '../farming/garden'
import { fenceLines, gardenFencePieces } from '../farming/gardenFence'
import { GROUND_TERRAIN } from '../ground/constants'
import type { Ground } from '../ground/Ground'
import type { Vec2 } from '../iso/vector'
import type { GameMap, MapPiece } from '../maps/GameMap'
import type { FarmLayout, GardenSize } from '../player/PlayerDoc'

// Tiled pieces have positive IDs. Reserve stable negative keys for the generated runs, even as a side grows.
const SIDES = ['back', 'left', 'front', 'right']
const FIRST_RUN = -1000
export const GARDEN_SIGN_ID = -1100
export function fencePieceId(key: string) {
  if (key === 'sign') return GARDEN_SIGN_ID
  const [side, index] = key.split(':')
  return FIRST_RUN - SIDES.indexOf(side!) * 10 - Number(index)
}

/** A move names the corner of the first plantable cell. The first rear run always starts there. */
export function gardenOrigin(layout: FarmLayout, original: FieldOrigin): FieldOrigin {
  const run = layout.moved[FIRST_RUN]
  return run ? { u: run.x - 0.5 - GARDEN_MARGIN_CELLS, v: run.y - GARDEN_MARGIN_CELLS } : original
}

export function originForMove(at: Vec2): FieldOrigin {
  return { u: Math.round(at.x) - GARDEN_MARGIN_CELLS, v: Math.round(at.y) - GARDEN_MARGIN_CELLS }
}

export function gardenPiece(origin: FieldOrigin, size: GardenSize): MapPiece {
  const { u0, v0, u1, v1 } = fenceLines(origin, size)
  return {
    id: GARDEN_SIGN_ID,
    piece: 'garden',
    position: { x: u0, y: v0 },
    footprint: [
      { x: u0, y: v0 },
      { x: u1, y: v0 },
      { x: u1, y: v1 },
      { x: u0, y: v1 },
    ],
  }
}

// Tiled owns the anchor. The rear corner stays put as the other sides expand.
export function gardenBica(map: GameMap, original: FieldOrigin, origin: FieldOrigin, level = 0) {
  const bica = map.pieces.find((piece) => piece.piece === 'bica_quebrada')
  if (!bica) return
  return pieceAt(bicaAtLevel(map, bica, level), {
    u: bica.position.x + (origin.u - original.u),
    v: bica.position.y + (origin.v - original.v),
  })
}

export function recordFence(
  layout: FarmLayout,
  original: FieldOrigin,
  origin: FieldOrigin,
  size: GardenSize,
  bica?: MapPiece,
) {
  const home = origin.u === original.u && origin.v === original.v
  if (bica) {
    if (home) delete layout.moved[bica.id]
    else layout.moved[bica.id] = bica.position
  }
  for (const run of gardenFencePieces(origin, size)) {
    const id = fencePieceId(run.key)
    if (home) delete layout.moved[id]
    else layout.moved[id] = { x: run.u, y: run.v }
  }
}

/** Shift only the plot zone, preserving the original map used by other farms. */
export function moveFieldZone(map: GameMap, origin: FieldOrigin) {
  const from = fieldZoneOrigin(map)
  if (!from || (from.u === origin.u && from.v === origin.v)) return
  map.zones = map.zones.map((zone) =>
    zone.kind !== ZONE_KIND.plot
      ? zone
      : { ...zone, area: zone.area.map((p) => ({ x: p.x + origin.u - from.u, y: p.y + origin.v - from.v })) },
  )
}

/** On a moved farm the map's starter patch is already represented by explicit doc tiles at their new location. */
export function removeStarterSoil(ground: Ground, layout: FarmLayout) {
  if (!layout.moved[FIRST_RUN]) return
  const cells: FieldOrigin[] = []
  for (let v = 0; v < ground.height; v++)
    for (let u = 0; u < ground.width; u++) if (ground.terrainOf(u, v) === GROUND_TERRAIN.tilled) cells.push({ u, v })
  for (const { u, v } of cells) ground.setCell(u, v, GROUND_TERRAIN.grass)
}
