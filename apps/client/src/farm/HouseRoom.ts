import {
  HOUSE_PIECE,
  houseFileOf,
  loadTiledMap,
  vec2,
  type GameMap,
  type MapPiece,
  type TiledMap,
  type Vec2,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { farmMapKey, PIECES_ATLAS_KEY, SHADOW_FRAME_SUFFIX } from '../constants/assets'
import { HOUSE_LOOK, ROOM_LAYER } from '../constants/interiors'
import { SHADOW_ALPHA } from '../constants/shadow'
import type { ViewStretch } from '../view/PixelCamera'
import { addPieceImage } from '../world/PieceLayer'
import { roomFocus, roomWidth, type RoomFloor } from './roomView'

type Image = Phaser.GameObjects.Image

/** A piece people use, and its picture. */
export interface RoomPiece {
  piece: MapPiece
  image: Image
}

/** The inside of the farmhouse as its renovations left it (#201): the bedroom, then the kitchen beside it (#803). */
export class HouseRoom {
  readonly map: GameMap
  readonly sill: Image
  /** The kitchen's wood stove, once there is a kitchen. */
  readonly stove: RoomPiece | undefined
  /** All that is drawn, each with its place at scale 1. */
  private readonly drawn = new Map<Image, Vec2>()
  private readonly floor: RoomFloor

  constructor(
    private readonly scene: Phaser.Scene,
    readonly tier: number,
    private readonly depth: number,
  ) {
    this.map = loadTiledMap(scene.cache.tilemap.get(farmMapKey(houseFileOf(tier))).data as TiledMap)
    // The map's last row is the door's: only its sill stands there.
    this.floor = { width: this.map.widthTiles, depth: this.map.heightTiles - 1 }
    const pieces = this.map.pieces.map((piece) => ({ piece, image: this.draw(piece) }))
    this.sill = pieces.find(({ piece }) => piece.piece === HOUSE_LOOK.sill)!.image
    this.stove = pieces.find(({ piece }) => piece.piece === HOUSE_PIECE.stove)
  }

  /** Every picture in it: the bed takes its own from here, and the lights hang on them. */
  get images(): Image[] {
    return [...this.drawn.keys()]
  }

  /** The bedroom alone shrinks to fit a narrow phone; from the kitchen on the view follows the farmer at full size. */
  scaleFor(viewWidth: number): number {
    return this.tier === 0 ? Math.min(1, viewWidth / roomWidth(this.floor)) : 1
  }

  viewStretch(viewWidth: number, scale: number): ViewStretch {
    return roomFocus(this.floor, viewWidth, scale)
  }

  fit(scale: number): void {
    for (const [image, { x, y }] of this.drawn) image.setScale(scale).setPosition(x * scale, y * scale)
  }

  destroy(): void {
    for (const image of this.drawn.keys()) image.destroy()
  }

  private draw(piece: MapPiece): Image {
    const name = piece.piece
    const image = addPieceImage(this.scene, piece)
    if (HOUSE_LOOK.castsShadow.has(name)) this.castShadow(name, image)
    if (name === HOUSE_LOOK.window) image.y -= HOUSE_LOOK.windowLift
    this.drawn.set(image.setDepth(this.depth + this.layerOf(name, image)), vec2(image.x, image.y))
    return image
  }

  private layerOf(name: string, image: Image): number {
    if (HOUSE_LOOK.freeStanding.has(name)) return ROOM_LAYER.people + image.y
    if (HOUSE_LOOK.againstWall.has(name)) return ROOM_LAYER.againstWall
    // A tap's rim is drawn just below its picture: the sill keeps it over the boards it shares an edge with.
    return name === HOUSE_LOOK.sill ? ROOM_LAYER.sill : ROOM_LAYER.boards
  }

  private castShadow(name: string, { x, y }: Image): void {
    const shadow = this.scene.add
      .image(x, y, PIECES_ATLAS_KEY, name + SHADOW_FRAME_SUFFIX)
      .setDepth(this.depth + ROOM_LAYER.shadow)
      .setAlpha(SHADOW_ALPHA)
    this.drawn.set(shadow, vec2(x, y))
  }
}
