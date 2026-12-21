import { cellsOfPiece, pieceAt, type MapPiece, type Vec2 } from '@ff2/shared'

/** Project both footprints from the same drag delta without marking the grass between them. */
export function moveCells(piece: MapPiece, position: Vec2, attachment?: MapPiece) {
  const cells = cellsOfPiece(pieceAt(piece, { u: position.x, v: position.y }))
  if (attachment) {
    const { x, y } = attachment.position
    cells.push(
      ...cellsOfPiece(
        pieceAt(attachment, { u: x + (position.x - piece.position.x), v: y + (position.y - piece.position.y) }),
      ),
    )
  }
  return cells
}
