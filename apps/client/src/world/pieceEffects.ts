import type Phaser from 'phaser'
import type { EffectArt } from '../constants/effects'
import { PIECE_LOOP_EFFECTS } from '../constants/motion'
import { addStripAnimation, LOOP_FOREVER } from '../entities/asepriteSheet'
import { pieceNameOf } from './pieceName'

/** Just over the piece it belongs to, under anyone standing in front of it. */
const OVER_PIECE = 0.5

/** Loops an effect drawn on a piece's own frame over that piece. Undefined when the effect was not exported. */
export function loopOnPiece(
  scene: Phaser.Scene,
  piece: Phaser.GameObjects.Image,
  effect: EffectArt,
): Phaser.GameObjects.Sprite | undefined {
  if (!addStripAnimation(scene, effect.key, LOOP_FOREVER)) return undefined
  return scene.add
    .sprite(piece.x, piece.y, effect.key)
    .setOrigin(...effect.origin)
    .setFlipX(piece.flipX)
    .setDepth(piece.depth + OVER_PIECE)
    .play(effect.key)
}

/** Plays each piece's looping effect (PIECE_LOOP_EFFECTS) on its foot. */
export function addPieceEffects(scene: Phaser.Scene, pieces: readonly Phaser.GameObjects.Image[]): void {
  for (const piece of pieces) {
    const effect = PIECE_LOOP_EFFECTS[pieceNameOf(piece)]
    if (effect) loopOnPiece(scene, piece, effect)
  }
}
