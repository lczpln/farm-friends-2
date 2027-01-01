import {
  PLACE_STEP_TILES,
  pieceAt,
  rectPolygon,
  someCellUnder,
  type GroundPolygon,
  type MapPiece,
  type Vec2,
} from '@ff2/shared'

/** A quarter square of ground (`PLACE_STEP_TILES`), the measure of what a piece takes. */
export interface GroundCell {
  column: number
  row: number
}

/** The ground a piece takes where it stands, as the rules count it; the whole square when it has none of its own. */
export function groundCellsOf({ footprint, position }: Pick<MapPiece, 'footprint' | 'position'>): GroundCell[] {
  const cells: GroundCell[] = []
  someCellUnder(footprint.length ? footprint : squareUnder(position), (column, row) => {
    cells.push({ column, row })
    return false
  })
  return cells
}

/** The ground of a piece in hand over a place, with what comes along with it. */
export function moveCells(piece: MapPiece, position: Vec2, attachment?: MapPiece): GroundCell[] {
  const cells = groundCellsOf(pieceAt(piece, { u: position.x, v: position.y }))
  if (!attachment) return cells
  const { x, y } = attachment.position
  const along = { u: x + position.x - piece.position.x, v: y + position.y - piece.position.y }
  return [...cells, ...groundCellsOf(pieceAt(attachment, along))]
}

function squareUnder({ x, y }: Vec2): GroundPolygon {
  return rectPolygon(Math.floor(x), Math.floor(y), Math.floor(x) + 1, Math.floor(y) + 1)
}

/** How many of them go along the side of a square. */
export const GROUND_CELLS_PER_SQUARE = 1 / PLACE_STEP_TILES
