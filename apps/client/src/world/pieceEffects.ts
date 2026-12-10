import type Phaser from 'phaser'
import { PIECE_LOOP_EFFECTS } from '../constants/motion'
import { addStripAnimation, LOOP_FOREVER } from '../entities/asepriteSheet'
import { pieceNameOf } from './pieceName'

/** Just over the piece it belongs to, under anyone standing in front of it. */
const OVER_PIECE = 0.5

/** Plays each piece's looping effect (PIECE_LOOP_EFFECTS) on its foot. A piece whose effect was not exported shows none. */
export function addPieceEffects(scene: Phaser.Scene, pieces: readonly Phaser.GameObjects.Image[]): void {
  for (const piece of pieces) {
    const effect = PIECE_LOOP_EFFECTS[pieceNameOf(piece)]
    if (!effect || !addStripAnimation(scene, effect.key, LOOP_FOREVER)) continue
    scene.add
      .sprite(piece.x, piece.y, effect.key)
      .setOrigin(...effect.origin)
      .setFlipX(piece.flipX)
      .setDepth(piece.depth + OVER_PIECE)
      .play(effect.key)
  }
}
