import type { MapPiece } from '@ff2/shared'
import type Phaser from 'phaser'

/**
 * The map piece a piece image shows. A still piece's frame is its name; a looping piece (PIECE_LOOPS) changes frame
 * as it plays, so PieceLayer stores the name on the object.
 */
export function pieceNameOf(image: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite): string {
  return image.name || image.frame.name
}

/** Only Mata has fixed broadleaf scenery. The original map frame still governs saves and collisions. */
export function pieceArtFrame({ scenery, piece }: MapPiece): string {
  return scenery && (piece === 'arvore' || piece === 'arvore_larga') ? 'arvore_cipos' : piece
}
