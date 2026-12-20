import {
  tileToWorld,
  vec2,
  MAP_ID,
  isPlacedBuildId,
  BUILD_FRAME,
  type Build,
  isDecorationId,
  isBuildingFrame,
  PLACED_PIECE_FIRST_ID,
  placedMapPiece,
  type FarmLayout,
  type GameMap,
} from '@ff2/shared'
import { SCAFFOLD, scaffoldFoot } from '../constants/carpentry'
import type Phaser from 'phaser'
import type { Interactions } from '../interaction/Interactions'
import type { GroundShadows } from '../world/GroundShadows'
import type { OcclusionFade } from '../world/OcclusionFade'
import { addPieceImage, shadowStampOf } from '../world/PieceLayer'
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
  const placed = layout.placed.filter(
    (piece) => piece.map === MAP_ID.farm && (isDecorationId(piece.frame) || isBuildingFrame(piece.frame)),
  )
  let changed = false
  for (let i = map.pieces.length - 1; i >= 0; i--) {
    const piece = map.pieces[i]!
    if (
      piece.id < PLACED_PIECE_FIRST_ID ||
      (!isDecorationId(piece.piece) && !isBuildingFrame(piece.piece)) ||
      placed.some((p) => p.id === piece.id && p.frame === piece.piece)
    )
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

/** The site uses the final building's footprint. Switch its art as soon as the room settles the job. */
export function syncBuildSite(
  map: GameMap,
  images: Phaser.GameObjects.Image[],
  encoded: string,
  shadows: GroundShadows,
  occlusion: OcclusionFade,
) {
  const job: Build | null = encoded ? JSON.parse(encoded) : null
  const what = job?.what
  const build = isPlacedBuildId(what) ? what : null
  for (const [index, piece] of map.pieces.entries()) {
    if (piece.id < PLACED_PIECE_FIRST_ID || !isBuildingFrame(piece.piece)) continue
    const image = images[index]!
    const frame = build && piece.piece === BUILD_FRAME[build] ? SCAFFOLD[build] : piece.piece
    if (image.frame.name === frame) continue
    const at =
      build && frame !== piece.piece
        ? scaffoldFoot(piece.position, build)
        : tileToWorld(piece.position.x, piece.position.y, vec2())
    image.setFrame(frame).setPosition(at.x, at.y)
    shadows.replace(piece.id, shadowStampOf(image.texture, frame, piece, image.x, image.y))
    occlusion.moved(image)
  }
}
