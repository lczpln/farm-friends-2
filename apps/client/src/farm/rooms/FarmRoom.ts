import { loadTiledMap, type GameMap, type MapPiece, type TiledMap } from '@ff2/shared'
import type Phaser from 'phaser'
import { farmMapKey } from '../../constants/assets'
import { ROOM_LAYER, type RoomLook } from '../../constants/interiors'
import { addPieceImage } from '../../world/PieceLayer'
import { layPiece, standPiece } from '../../world/StandingPieces'
import { addRoomShadow } from './roomShadow'

type Image = Phaser.GameObjects.Image

/** A piece people use, and its picture. */
export interface RoomPiece {
  piece: MapPiece
  image: Image
}

/**
 * The base of every room of the farm's buildings: its map and the map's pieces on their layers. It is a map
 * like any other: no size, framing or view of its own. A room says only its map, its look and what lives in it.
 */
export abstract class FarmRoom {
  readonly map: GameMap
  /** The picture of its own door's sill, where it has one. */
  readonly sill: Image | undefined
  protected readonly pieces: readonly RoomPiece[]
  /** All that is drawn in it, gone with it. */
  private readonly pictures: Phaser.GameObjects.GameObject[] = []

  protected constructor(
    protected readonly scene: Phaser.Scene,
    file: string,
    readonly depth: number,
    private readonly look: RoomLook,
  ) {
    this.map = loadTiledMap(scene.cache.tilemap.get(farmMapKey(file)).data as TiledMap)
    this.pieces = this.map.pieces.map((piece) => ({ piece, image: this.lay(piece) }))
    this.sill = this.pieces.find(({ piece }) => piece.piece === look.sill)?.image
  }

  /** Once a frame while it is on show; `minute` is the day's. */
  update(_minute: number): void {}

  destroy(): void {
    for (const picture of this.pictures) picture.destroy()
    this.pictures.length = 0
  }

  /** A picture of the room, which goes with it. */
  protected add<P extends Phaser.GameObjects.GameObject>(picture: P): P {
    this.pictures.push(picture)
    return picture
  }

  private lay(piece: MapPiece): Image {
    const name = piece.piece
    const image = addPieceImage(this.scene, piece)
    if (this.look.castsShadow?.has(name)) this.add(addRoomShadow(image, this.depth))
    if (this.look.freeStanding?.has(name)) standPiece(image, piece, this.depth + ROOM_LAYER.people)
    else layPiece(image, this.depth + this.layerOf(name))
    image.y -= this.look.hung?.[name] ?? 0
    return this.add(image)
  }

  private layerOf(name: string): number {
    const { look } = this
    if (look.againstWall?.has(name)) return ROOM_LAYER.againstWall
    // A tap's rim is drawn just below its picture: the sill keeps it over the boards it shares an edge with.
    return name === look.sill ? ROOM_LAYER.sill : ROOM_LAYER.boards
  }
}
