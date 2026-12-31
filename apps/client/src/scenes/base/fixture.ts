import type { MapPiece } from '@ff2/shared'
import type Phaser from 'phaser'
import type { MapParts } from './MapParts'

/** A thing of a map one walks up to and uses: where it stands and its image. */
export interface Fixture {
  piece: MapPiece
  image: Phaser.GameObjects.Image
}

type Pieces = Pick<MapParts, 'map' | 'pieceImages'>

/** `map.pieces` and `pieceImages` go side by side. */
export function fixtureOf({ map, pieceImages }: Pieces, piece: MapPiece | undefined): Fixture | undefined {
  const image = piece && pieceImages[map.pieces.indexOf(piece)]
  return piece && image && { piece, image }
}

/** The first thing drawn with an atlas frame. */
export function fixtureNamed({ map, pieceImages }: Pieces, frame: string): Fixture | undefined {
  const index = pieceImages.findIndex(({ name }) => name === frame)
  const piece = map.pieces[index]
  return piece && { piece, image: pieceImages[index]! }
}
