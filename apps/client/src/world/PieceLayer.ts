import { isBarnFrame, isFallenTree, tileToWorld, vec2, type GameMap, type MapPiece } from '@ff2/shared'
import type Phaser from 'phaser'
import { PIECES_ATLAS_KEY, SHADOW_FRAME_SUFFIX } from '../constants/assets'
import { LOOP_SPEED_SPREAD, PIECE_LOOPS } from '../constants/motion'
import { LYING_SHADOW, SHADOW_COLOUR } from '../constants/shadow'
import { addAtlasLoop } from './atlasLoop'
import { depthOfPiece } from './depth'
import { GroundShadows, type ShadowStamp } from './GroundShadows'
import { loopSpreadAt } from './loopSpread'
import { addPieceEffects } from './pieceEffects'
import { pieceArtFrame } from './pieceName'
import type { WorldBounds } from './worldBounds'

/**
 * The map's static pieces (house, props, trees) as y-sorted images, and their ground shadows (GroundShadows: one
 * render texture, baked again as the sun moves). Pieces with a loop
 * (PIECE_LOOPS: wind sway, pond water) are sprites playing it, each from its own frame and at its own speed.
 * `artFrameOf` picks the atlas frame a piece is drawn with, where a map shows some pieces with other art.
 */
export function createPieceLayer(
  scene: Phaser.Scene,
  map: GameMap,
  bounds: WorldBounds,
  artFrameOf: (piece: MapPiece) => string = pieceArtFrame,
): { images: Phaser.GameObjects.Image[]; shadows: GroundShadows } {
  const shadows = new GroundShadows(scene, bounds)
  const atlas = scene.textures.get(PIECES_ATLAS_KEY)
  const foot = vec2()

  const images = map.pieces.map((piece) => {
    tileToWorld(piece.position.x, piece.position.y, foot)
    const frame = artFrameOf(piece)
    const stamp = shadowStampOf(atlas, frame, piece, foot.x, foot.y)
    if (stamp) shadows.add({ ...stamp, pieceId: piece.id })
    return addPieceImage(scene, piece, frame)
  })

  // The thermometer hangs on the front wall and must sort with it, not with the ground behind the house.
  const thermometer = images.find((image) => image.name === 'termometro')
  if (thermometer) {
    const house = images.find((image) => image.name === 'casa-pedra')
    if (house) {
      const offsetX = thermometer.x - house.x,
        offsetY = thermometer.y - house.y
      const align = () =>
        thermometer
          .setPosition(house.x + offsetX * house.scaleX, house.y + offsetY * house.scaleY)
          .setDepth(house.depth + 0.001)
          .setVisible(house.visible)
          .setAlpha(house.alpha)
          .setScale(house.scaleX, house.scaleY)
      align()
      scene.events.on('postupdate', align)
      thermometer.once('destroy', () => scene.events.off('postupdate', align))
    }
  }
  addPieceEffects(scene, images)
  return { images, shadows }
}

/**
 * One piece's image on its foot (a sprite playing its loop when it has one), named by its frame and drawn by its foot.
 * The atlas frame's pivot (the foot) becomes the image's origin.
 */
const doors = new WeakMap<Phaser.GameObjects.Image, Phaser.GameObjects.Image>()
export function buildingDoor(image: Phaser.GameObjects.Image) {
  return doors.get(image)
}
export function addPieceImage(
  scene: Phaser.Scene,
  piece: MapPiece,
  frame = pieceArtFrame(piece),
): Phaser.GameObjects.Image {
  const foot = tileToWorld(piece.position.x, piece.position.y, vec2())
  const image = (loopingPiece(scene, frame, foot.x, foot.y) ?? scene.add.image(foot.x, foot.y, PIECES_ATLAS_KEY, frame))
    .setName(frame)
    .setDepth(depthOfPiece(piece))
  const barn = isBarnFrame(piece.piece)
  if (barn || piece.piece.startsWith('galinheiro_')) {
    const door = scene.add.image(
      image.x,
      image.y,
      PIECES_ATLAS_KEY,
      barn ? 'celeiro-porta_closed' : 'galinheiro-porta_closed',
    )
    doors.set(image, door)
    const align = () => {
      door
        .setPosition(image.x, image.y)
        .setDepth(image.depth + 0.001)
        .setScale(image.scaleX, image.scaleY)
        .setAlpha(image.alpha)
        .setVisible(image.visible && image.frame.name === piece.piece)
    }
    align()
    scene.events.on('postupdate', align)
    image.once('destroy', () => {
      scene.events.off('postupdate', align)
      door.destroy()
    })
  }
  return image
}

/** The ground shadow a piece frame casts with its foot at (x, y), if its atlas has one. */
export function shadowStampOf(
  atlas: Phaser.Textures.Texture,
  frameName: string,
  piece: Pick<MapPiece, 'footprint'>,
  x: number,
  y: number,
): ShadowStamp | null {
  if (frameName === 'termometro') return null
  if (isFallenTree(frameName) && atlas.has(frameName)) return lyingShadowOf(atlas.get(frameName), frameName, x, y)
  const shadowFrame = `${frameName}${SHADOW_FRAME_SUFFIX}`
  if (!atlas.has(shadowFrame)) return null
  const frame = atlas.get(shadowFrame)
  const height = castHeight(piece, y - frame.pivotY * frame.realHeight, y)
  return { frame: shadowFrame, x, y, pivotX: frame.pivotX, pivotY: frame.pivotY, height }
}

/** A lying piece's shadow: its own silhouette in the shadow colour, dropped off the light (LYING_SHADOW). */
function lyingShadowOf(frame: Phaser.Textures.Frame, frameName: string, x: number, y: number): ShadowStamp {
  const { drop, height } = LYING_SHADOW
  return { frame: frameName, x, y, pivotX: frame.pivotX, pivotY: frame.pivotY, height, tint: SHADOW_COLOUR, drop }
}

/** How tall a piece stands over the ground behind it (world px): from its sprite's top to its footprint's back. */
function castHeight(piece: Pick<MapPiece, 'footprint'>, spriteTop: number, footY: number): number {
  let back = footY
  const corner = vec2()
  for (const point of piece.footprint) back = Math.min(back, tileToWorld(point.x, point.y, corner).y)
  return back - spriteTop
}

function loopingPiece(scene: Phaser.Scene, name: string, x: number, y: number): Phaser.GameObjects.Sprite | undefined {
  const key = PIECE_LOOPS[name]
  const frames = key ? addAtlasLoop(scene, PIECES_ATLAS_KEY, key) : 0
  if (!key || !frames) return undefined
  const spread = loopSpreadAt(x, y)
  // Each atlas frame carries its pivot, so the sprite stands on the piece's foot on every frame.
  return scene.add.sprite(x, y, PIECES_ATLAS_KEY, `${key} 0`).play({
    key,
    startFrame: Math.floor(spread * frames),
    timeScale: 1 + (spread * 2 - 1) * LOOP_SPEED_SPREAD,
  })
}
