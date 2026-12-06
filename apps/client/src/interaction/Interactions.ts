import { isPointInPolygon, tileToWorld, vec2, type GameMap, type MapPiece, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import {
  ACTION,
  ACTIONS_BY_TARGET,
  BUBBLE_ARC_RADIUS,
  GROUND_BUBBLE_LIFT_PX,
  GROUND_TARGET,
  KEYBOARD_REACH_TILES,
  type ActionId,
} from '../constants/interaction'
import type { Interactable } from './Interactable'

const ZONE_PREFIX = 'zone:'
const PIECE_PREFIX = 'piece:'
const TILE_CENTRE_OFFSET = 0.5

/** Every bubble list starts with "walk there". */
const withWalk = (actions: readonly ActionId[] = []): readonly ActionId[] => [ACTION.walk, ...actions]

interface PieceTarget {
  piece: MapPiece
  target: string
  anchor: Vec2
  actions: readonly ActionId[]
}

/**
 * Turns a tap into what the player can do there: a piece with actions (hit pixel-perfect on its sprite), a zone
 * with actions (hit by the tapped tile), or plain ground (walk only).
 */
export class Interactions {
  private readonly byImage = new Map<Phaser.GameObjects.GameObject, PieceTarget>()
  private readonly pieces: PieceTarget[] = []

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
      const pieceTarget = { piece, target, anchor: vec2(top.x, top.y + BUBBLE_ARC_RADIUS), actions: withWalk(actions) }
      this.byImage.set(image, pieceTarget)
      this.pieces.push(pieceTarget)
    })
  }

  /** What a tap at a ground point (tiles), over these interactive objects, offers. Never undefined: walk at least. */
  at(tile: Vec2, over: readonly Phaser.GameObjects.GameObject[]): Interactable {
    const tapped = vec2(tile.x, tile.y)
    for (const gameObject of over) {
      const piece = this.byImage.get(gameObject)
      if (piece) return { target: piece.target, anchor: piece.anchor, tile: tapped, actions: piece.actions }
    }
    const zone = this.zoneAt(tapped)
    if (zone) return zone
    const anchor = tileToWorld(tapped.x, tapped.y, vec2())
    anchor.y -= GROUND_BUBBLE_LIFT_PX
    return { target: GROUND_TARGET, anchor, tile: tapped, actions: withWalk() }
  }

  /** For the keyboard: the zone the player stands in, else the nearest piece with actions within reach. */
  nearest(position: Vec2): Interactable | undefined {
    const zone = this.zoneAt(vec2(position.x, position.y))
    if (zone) return zone
    let best: PieceTarget | undefined
    let bestDistance = KEYBOARD_REACH_TILES
    for (const pieceTarget of this.pieces) {
      const { x, y } = pieceTarget.piece.position
      const distance = Math.hypot(x - position.x, y - position.y)
      if (distance <= bestDistance) {
        best = pieceTarget
        bestDistance = distance
      }
    }
    return (
      best && { target: best.target, anchor: best.anchor, tile: vec2(position.x, position.y), actions: best.actions }
    )
  }

  /** Whether a cell (whole tiles) lies in a zone of this kind (its centre is inside the zone's area). */
  cellInZone(u: number, v: number, kind: string): boolean {
    const centreU = u + TILE_CENTRE_OFFSET
    const centreV = v + TILE_CENTRE_OFFSET
    return this.map.zones.some((zone) => zone.kind === kind && isPointInPolygon(centreU, centreV, zone.area))
  }

  /** The zone with actions at a ground point; bubbles open over the centre of that tile. */
  private zoneAt(tile: Vec2): Interactable | undefined {
    for (const zone of this.map.zones) {
      const target = `${ZONE_PREFIX}${zone.kind}`
      const actions = ACTIONS_BY_TARGET[target]
      if (!actions || !isPointInPolygon(tile.x, tile.y, zone.area)) continue
      const anchor = tileToWorld(
        Math.floor(tile.x) + TILE_CENTRE_OFFSET,
        Math.floor(tile.y) + TILE_CENTRE_OFFSET,
        vec2(),
      )
      anchor.y -= GROUND_BUBBLE_LIFT_PX
      return { target, anchor, tile, actions: withWalk(actions) }
    }
    return undefined
  }
}
