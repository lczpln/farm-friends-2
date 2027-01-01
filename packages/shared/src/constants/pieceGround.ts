import type { GroundPolygon } from '../collision/polygon'
import { FARM_PIECE } from './reach'

/**
 * The ground of the pieces whose tile in the pieces tileset says it wrong: atelier gives every piece one rectangle
 * round its base. Offsets from the foot, in tiles; read as the map loads (`readPieceTiles`), so walking, placing and
 * the marks on the ground all see the same shape.
 */
export const PIECE_GROUND: Readonly<Partial<Record<string, GroundPolygon>>> = {
  // Walls and deck, then the steps before the door: things go flush against the deck on both sides of them.
  [FARM_PIECE.house]: [
    { x: -1.9, y: -2 },
    { x: 1.68, y: -2 },
    { x: 1.68, y: 2.7 },
    { x: 0.07, y: 2.7 },
    { x: 0.07, y: 3.18 },
    { x: -0.96, y: 3.18 },
    { x: -0.96, y: 2.7 },
    { x: -1.9, y: 2.7 },
  ],
  // The trunk with its roots, then the ladder down the front: the tile has only the core of the trunk.
  'casa-na-arvore': [
    { x: -0.45, y: -0.45 },
    { x: 0.6, y: -0.45 },
    { x: 0.6, y: 0.6 },
    { x: 0.2, y: 0.6 },
    { x: 0.2, y: 1.98 },
    { x: -0.42, y: 1.98 },
    { x: -0.42, y: 0.6 },
    { x: -0.45, y: 0.6 },
  ],
}

/** The free ground before the house's steps, from its foot (tiles): nothing stands there, so the door is always free. */
export const HOUSE_DOORSTEP: GroundPolygon = [
  { x: -0.96, y: 3.18 },
  { x: 0.07, y: 3.18 },
  { x: 0.07, y: 4 },
  { x: -0.96, y: 4 },
]
