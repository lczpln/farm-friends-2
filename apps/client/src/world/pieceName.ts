import type { MapPiece } from '@ff2/shared'
import type Phaser from 'phaser'
import { gateFrame } from '../constants/gateDecorations'
import { TREE_LOOKS, type VariedTree } from '../constants/treeLooks'

/**
 * The map piece a piece image shows. A still piece's frame is its name; a looping piece (PIECE_LOOPS) changes frame
 * as it plays, so PieceLayer stores the name on the object.
 */
export function pieceNameOf(image: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite): string {
  return image.name || image.frame.name
}

/** The drawing a tree wears: one of its kind's (TREE_LOOKS), kept by its id. Any other frame is its own drawing. */
export function treeLook(frame: string, id: number): string {
  if (!isVariedTree(frame)) return frame
  const looks = TREE_LOOKS[frame]
  return looks[id % looks.length]!
}

function isVariedTree(frame: string): frame is VariedTree {
  return Object.hasOwn(TREE_LOOKS, frame)
}

/** Fixed broadleaf scenery wears vines. The original map frame still governs saves and collisions. */
export function pieceArtFrame({ scenery, piece, id, onRight }: MapPiece): string {
  if (onRight !== undefined) return gateFrame(piece, '', onRight)
  const hasVines = scenery && (piece === 'arvore' || piece === 'arvore_larga')
  return treeLook(hasVines ? 'arvore_cipos' : piece, id)
}

/**
 * A farm map piece's art. The Serra farm's scenery pines show araucarias (#641), so they never read as the choppable
 * pine. Only farms use this: the Morro's scenery pines stay pines.
 */
export function farmPieceArtFrame(piece: MapPiece): string {
  if (piece.scenery && piece.piece === 'pinheiro') return treeLook('pinheiro_araucaria', piece.id)
  return pieceArtFrame(piece)
}
