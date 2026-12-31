import type Phaser from 'phaser'
import { PIECE_LIGHTS, type PieceLight } from '../../constants/lighting'
import { pieceNameOf } from '../../world/pieceName'
import type { WorldLighting } from '../../world/WorldLighting'

type Image = Phaser.GameObjects.Image

/** A room's own lights: the farmhouse's windows, every lamp the owner stood inside and the fires that burn. */
export class RoomLights {
  private lights: object[] = []
  /** The fires lit on the room's pictures. */
  private readonly glows = new Map<Image, readonly PieceLight[]>()

  constructor(
    private readonly lighting: WorldLighting,
    /** The pictures of the room on show, the size they are drawn at, and whether the player is in a room. */
    private readonly shown: () => { pictures: readonly Image[]; scale: number; isInside: boolean },
  ) {}

  /** Hangs them again on what stands in the room now. */
  refresh(): void {
    for (const light of this.lights) this.lighting.removeLight(light)
    const { pictures, scale, isInside } = this.shown()
    this.lights = pictures.flatMap((image) =>
      [...(PIECE_LIGHTS[pieceNameOf(image)] ?? []), ...(this.glows.get(image) ?? [])].map(({ x, y, kind }) =>
        this.lighting.addLight(image.x + x * scale, image.y + y * scale, kind),
      ),
    )
    this.lighting.setInterior(isInside ? this.lights : undefined)
  }

  /** A fire on one of the room's pictures lights it until the returned call. */
  glow(image: Image, spots: readonly PieceLight[]): () => void {
    this.glows.set(image, spots)
    this.refresh()
    return () => {
      this.glows.delete(image)
      this.refresh()
    }
  }
}
