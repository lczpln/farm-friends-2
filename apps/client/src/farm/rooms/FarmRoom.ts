import { loadTiledMap, type GameMap, type MapPiece, type TiledMap } from '@ff2/shared'
import type Phaser from 'phaser'
import { farmMapKey } from '../../constants/assets'
import { ROOM_LAYER, type RoomLook } from '../../constants/interiors'
import type { ViewStretch } from '../../view/PixelCamera'
import { addPieceImage } from '../../world/PieceLayer'
import { RoomPictures } from './RoomPictures'
import { addRoomShadow } from './roomShadow'
import { roomFocus, roomWidth, type RoomFloor } from './roomView'

type Image = Phaser.GameObjects.Image

/** A piece people use, and its picture. */
export interface RoomPiece {
  piece: MapPiece
  image: Image
}

/**
 * The base of every room of the farm's buildings: its map, the map's pieces on their layers, its size on the screen and
 * where the view rests in it. A room of its own says only its map, its look and what lives in it.
 */
export abstract class FarmRoom {
  readonly map: GameMap
  /** The picture of its own door's sill, where it has one. */
  readonly sill: Image | undefined
  /** The size it is drawn at. */
  scale = 1
  protected readonly pieces: readonly RoomPiece[]
  protected readonly pictures = new RoomPictures()
  private readonly floor: RoomFloor

  protected constructor(
    protected readonly scene: Phaser.Scene,
    file: string,
    readonly depth: number,
    private readonly look: RoomLook,
  ) {
    this.map = loadTiledMap(scene.cache.tilemap.get(farmMapKey(file)).data as TiledMap)
    // The map's last row is the door's: only its sill stands there.
    this.floor = { width: this.map.widthTiles, depth: this.map.heightTiles - 1 }
    this.pieces = this.map.pieces.map((piece) => ({ piece, image: this.lay(piece) }))
    this.sill = this.pieces.find(({ piece }) => piece.piece === look.sill)?.image
  }

  /** The size it is drawn at in a view this wide: it shrinks to be seen whole on a narrow phone. */
  scaleFor(viewWidth: number): number {
    return Math.min(1, viewWidth / roomWidth(this.floor))
  }

  viewStretch(viewWidth: number): ViewStretch {
    return roomFocus(this.floor, viewWidth, this.scale)
  }

  fit(scale: number): void {
    this.scale = scale
    this.pictures.fit(scale)
  }

  /** Once a frame while it is on show; `minute` is the day's. */
  update(_minute: number): void {}

  destroy(): void {
    this.pictures.clear()
  }

  private lay(piece: MapPiece): Image {
    const name = piece.piece
    const image = addPieceImage(this.scene, piece)
    if (this.look.castsShadow?.has(name)) this.pictures.add(addRoomShadow(image, this.depth), image)
    image.setDepth(this.depth + this.layerOf(name, image.y))
    return this.pictures.add(image, { x: image.x, y: image.y - (this.look.hung?.[name] ?? 0) })
  }

  private layerOf(name: string, y: number): number {
    const { look } = this
    if (look.freeStanding?.has(name)) return ROOM_LAYER.people + y
    if (look.againstWall?.has(name)) return ROOM_LAYER.againstWall
    // A tap's rim is drawn just below its picture: the sill keeps it over the boards it shares an edge with.
    return name === look.sill ? ROOM_LAYER.sill : ROOM_LAYER.boards
  }
}
