import type { MAP_ID } from '@ff2/shared'
import {
  type DecorationId,
  type FarmLayout,
  type InteriorId,
  isMachineId,
  isProcessorId,
  roomPlaced,
  TOUCH_DECORATIONS,
  vec2,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { ACTION, type ActionId } from '../../constants/interaction'
import { ROOM_LAYER } from '../../constants/interiors'
import { machineActions } from '../../edit/machineActions'
import type { Interactable } from '../../interaction/Interactable'
import { addPieceImage } from '../../world/PieceLayer'
import { pieceCoversPoint } from '../../world/pieceOpacity'
import { standPiece } from '../../world/StandingPieces'
import { shelterFromWind } from '../../world/windBend'
import type { Processors } from '../Processors'
import type { CoopActions } from '../CoopActions'
import type { RoomPiece } from '../rooms/FarmRoom'
import { type InteriorParts, ROOM_DEPTH } from './InteriorParts'

/** What the bubbles of a piece hang on. */
export function pieceTarget({ piece, image }: RoomPiece, actions: ActionId[]): Interactable {
  return {
    target: 'piece:' + piece.piece,
    anchor: vec2(image.x, image.y),
    tile: piece.position,
    pieceId: piece.id,
    actions,
    outline: { images: [image] },
  }
}

/** The machines and decorations the owner stood in the room on show. */
export class PlacedInRoom {
  private readonly placed = new Map<number, RoomPiece>()

  constructor(
    private readonly parts: InteriorParts,
    private readonly processors: Processors,
    private readonly coop: CoopActions,
  ) {}

  get(id: number): RoomPiece | undefined {
    return this.placed.get(id)
  }

  views(): IterableIterator<RoomPiece> {
    return this.placed.values()
  }

  get images(): Phaser.GameObjects.Image[] {
    return [...this.placed.values()].map(({ image }) => image)
  }

  clear(): void {
    for (const { image } of this.placed.values()) image.destroy()
    this.placed.clear()
  }

  lay(layout: FarmLayout, area: InteriorId | typeof MAP_ID.farm): void {
    for (const piece of roomPlaced(this.parts.yard, layout, area)) {
      const image = addPieceImage(this.parts.scene, piece)
      shelterFromWind(image)
      standPiece(image, piece, ROOM_DEPTH + ROOM_LAYER.people)
      this.placed.set(piece.id, { piece, image })
    }
  }

  /** A tap on one of them opens what it offers; false when the point is on none. */
  select(x: number, y: number): boolean {
    const hit = this.hit(x, y)
    if (!hit) return false
    const { piece, image } = hit
    const { session, bubbles } = this.parts
    if (!isMachineId(piece.piece)) return this.showDecoration(hit)
    if (!session.canWork) return true
    if (isProcessorId(piece.piece)) return this.processors.show(piece, image)
    if (bubbles.isOpen) return false
    if (this.showIdleMill(hit)) return true
    const { store } = session
    const target = pieceTarget(hit, [ACTION.walk, ACTION.move, ACTION.storeDecoration])
    bubbles.show(target, {}, machineActions(store.doc, piece.id, store.now()))
    return true
  }

  /** The mill, in a room or in the yard, asks what to grind; false when it is another piece or it already grinds. */
  showIdleMill(hit: RoomPiece): boolean {
    const { piece } = hit
    if (piece.piece !== 'moedor') return false
    if (this.parts.session.store.doc.layout.placed.find((p) => p.id === piece.id)?.grind) return false
    this.coop.showMill(hit, pieceTarget(hit, []))
    return true
  }

  private hit(x: number, y: number): RoomPiece | undefined {
    return [...this.placed.values()]
      .filter(({ image }) => pieceCoversPoint(image, x, y))
      .sort((a, b) => b.image.depth - a.image.depth)[0]
  }

  private showDecoration(hit: RoomPiece): boolean {
    const { bubbles, session } = this.parts
    if (bubbles.isOpen) return false
    const touch = TOUCH_DECORATIONS.includes(hit.piece.piece as DecorationId) ? [ACTION.decorate] : []
    const own = session.canWork ? [ACTION.move, ACTION.storeDecoration] : []
    // A visitor has nothing to do with a still piece: the tap ends here.
    if (touch.length || own.length) bubbles.show(pieceTarget(hit, [ACTION.walk, ...touch, ...own]))
    return true
  }
}
