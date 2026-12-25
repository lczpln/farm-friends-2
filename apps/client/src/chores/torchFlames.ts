import type Phaser from 'phaser'
import { TORCH_FLAME } from '../constants/chores'
import { PIECE_LIGHTS } from '../constants/lighting'
import type { Box } from '../names/nameBox'
import { pieceNameOf } from '../world/pieceName'

/** The flames of the torches among a map's pieces (world px). */
export function torchFlames(pieces: readonly Phaser.GameObjects.Image[]): Box[] {
  const { halfWidth, halfHeight } = TORCH_FLAME
  return pieces.flatMap((piece) => {
    const flames = (PIECE_LIGHTS[pieceNameOf(piece)] ?? []).filter(({ kind }) => kind === 'torch')
    return flames.map((flame) => {
      const x = piece.x + flame.x
      const y = piece.y + flame.y
      return { left: x - halfWidth, right: x + halfWidth, top: y - halfHeight, bottom: y + halfHeight }
    })
  })
}
