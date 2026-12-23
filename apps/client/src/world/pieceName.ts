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

/** The araucarias standing in for the Serra farm's scenery pines (#641): two drawings, so a grove does not repeat. */
const SCENERY_PINES = ['pinheiro_araucaria', 'pinheiro_araucaria-b'] as const

/**
 * A farm map piece's art. Scenery pines show an araucaria, so they never read as the choppable pine; each keeps its
 * drawing by its map id. Only farms use this: the Morro's scenery pines stay pines.
 */
export function farmPieceArtFrame(piece: MapPiece): string {
  if (piece.scenery && piece.piece === 'pinheiro') return SCENERY_PINES[piece.id % SCENERY_PINES.length]!
  return pieceArtFrame(piece)
}
