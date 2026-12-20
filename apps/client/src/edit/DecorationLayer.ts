import {
  MAP_ID,
  isDecorationId,
  PLACED_PIECE_FIRST_ID,
  placedMapPiece,
  type FarmLayout,
  type GameMap,
} from '@ff2/shared'
import type Phaser from 'phaser'
import type { Interactions } from '../interaction/Interactions'
import type { GroundShadows } from '../world/GroundShadows'
import type { OcclusionFade } from '../world/OcclusionFade'
import { addPieceImage } from '../world/PieceLayer'
import { stand } from './MoveView'

/** Update the scene and its hit targets from the confirmed layout, including a visitor waiting at the gate. */
export function syncDecorations(
  scene: Phaser.Scene,
  map: GameMap,
  images: Phaser.GameObjects.Image[],
  layout: FarmLayout,
  shadows: GroundShadows,
  occlusion: OcclusionFade,
  interactions: Interactions,
  owner: boolean,
) {
  const placed = layout.placed.filter((piece) => piece.map === MAP_ID.farm && isDecorationId(piece.frame))
  let changed = false
  for (let i = map.pieces.length - 1; i >= 0; i--) {
    const piece = map.pieces[i]!
    if (piece.id < PLACED_PIECE_FIRST_ID || !isDecorationId(piece.piece) || placed.some((p) => p.id === piece.id))
      continue
    interactions.removePiece(piece.id)
    shadows.replace(piece.id, null)
    occlusion.remove(images[i]!)
    images[i]!.destroy()
    images.splice(i, 1)
    map.pieces.splice(i, 1)
    changed = true
  }
  for (const entry of placed) {
    if (map.pieces.some((p) => p.id === entry.id)) continue
    const piece = placedMapPiece(map, entry)
    const image = addPieceImage(scene, piece)
    stand(image, piece, shadows)
    images.push(image)
    map.pieces.push(piece)
    occlusion.add(image)
    interactions.addPiece(piece, image, undefined, owner)
    changed = true
  }
  return changed
}
