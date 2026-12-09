import { isPointInPolygon, SIGN_ZONE_KIND, type GameMap } from '@ff2/shared'
import type Phaser from 'phaser'
import { LABEL_FONT_KEY } from '../constants/ui'
import { SIGN_TEXT_LIFT } from '../constants/worldFeel'

/**
 * What the signposts read: each sign zone's name, written by the game over the placa piece standing in it, so one
 * piece serves every sign (critic, 2026-12-07). Returned for PlaceLabels to keep readable.
 */
export function createSignLabels(
  scene: Phaser.Scene,
  map: GameMap,
  pieceImages: readonly Phaser.GameObjects.Image[],
): Phaser.GameObjects.BitmapText[] {
  const labels: Phaser.GameObjects.BitmapText[] = []
  for (const zone of map.zones) {
    if (zone.kind !== SIGN_ZONE_KIND) continue
    const index = map.pieces.findIndex((piece) => isPointInPolygon(piece.position.x, piece.position.y, zone.area))
    const sign = pieceImages[index]
    if (!sign) continue
    const top = sign.getTopCenter()
    labels.push(
      scene.add
        .bitmapText(Math.round(top.x), Math.round(top.y - SIGN_TEXT_LIFT), LABEL_FONT_KEY, zone.name)
        .setOrigin(0.5, 1)
        .setDepth(sign.depth + 1),
    )
  }
  return labels
}
