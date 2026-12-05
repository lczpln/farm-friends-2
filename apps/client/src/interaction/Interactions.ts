import { isPointInPolygon, tileToWorld, vec2, type GameMap, type MapPiece, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import {
  ACTIONS_BY_TARGET,
  BUBBLE_ARC_RADIUS,
  KEYBOARD_REACH_TILES,
  ZONE_BUBBLE_LIFT_PX,
} from '../constants/interaction'
import type { Interactable } from './Interactable'

const ZONE_PREFIX = 'zone:'
const PIECE_PREFIX = 'piece:'
const TILE_CENTRE_OFFSET = 0.5

/**
 * Finds what the player can act on: pieces with actions (hit pixel-perfect on their sprite) and zones with
 * actions (hit by the tapped tile).
 */
export class Interactions {
  private readonly byImage = new Map<Phaser.GameObjects.GameObject, Interactable>()
  private readonly pieces: { piece: MapPiece; interactable: Interactable }[] = []

  constructor(
    private readonly map: GameMap,
    pieceImages: readonly Phaser.GameObjects.Image[],
  ) {
    map.pieces.forEach((piece, index) => {
      const target = `${PIECE_PREFIX}${piece.piece}`
      const actions = ACTIONS_BY_TARGET[target]
      const image = pieceImages[index]
      if (!actions || !image) return
      image.setInteractive({ pixelPerfect: true })
      const top = image.getTopCenter()
      const interactable = { target, anchor: vec2(top.x, top.y + BUBBLE_ARC_RADIUS), actions }
      this.byImage.set(image, interactable)
      this.pieces.push({ piece, interactable })
    })
  }

  /** The piece under the pointer, if it has actions. */
  pieceUnder(over: readonly Phaser.GameObjects.GameObject[]): Interactable | undefined {
    for (const gameObject of over) {
      const found = this.byImage.get(gameObject)
      if (found) return found
    }
    return undefined
  }

  /** The zone with actions at a ground point; bubbles open over the centre of that tile. */
  zoneAt(u: number, v: number): Interactable | undefined {
    for (const zone of this.map.zones) {
      const target = `${ZONE_PREFIX}${zone.kind}`
      const actions = ACTIONS_BY_TARGET[target]
      if (!actions || !isPointInPolygon(u, v, zone.area)) continue
      const anchor = tileToWorld(Math.floor(u) + TILE_CENTRE_OFFSET, Math.floor(v) + TILE_CENTRE_OFFSET, vec2())
      anchor.y -= ZONE_BUBBLE_LIFT_PX
      return { target, anchor, actions }
    }
    return undefined
  }

  /** For the keyboard: the zone the player stands in, else the nearest piece with actions within reach. */
  nearest(position: Vec2): Interactable | undefined {
    const zone = this.zoneAt(position.x, position.y)
    if (zone) return zone
    let best: Interactable | undefined
    let bestDistance = KEYBOARD_REACH_TILES
    for (const { piece, interactable } of this.pieces) {
      const distance = Math.hypot(piece.position.x - position.x, piece.position.y - position.y)
      if (distance <= bestDistance) {
        best = interactable
        bestDistance = distance
      }
    }
    return best
  }
}
