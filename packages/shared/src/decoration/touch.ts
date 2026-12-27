import { DECORATION, type DecorationId } from './catalogue'
import { MAP_ID } from '../maps/mapIds'
import type { FarmLayout } from '../player/PlayerDoc'
import type { Vec2 } from '../iso/vector'
import { PIECE_REACH_TILES } from '../constants/reach'

export const TOUCH_DECORATIONS = DECORATION.filter((d) => (d.effects as readonly string[]).includes('toque')).map(
  (d) => d.id,
)
/** The vane is inspected in the yard only. Its trick is local, never a room gesture. */
export const VANE_FRAME = 'galo-cata-vento'
export const YARD_TOUCH_DECORATIONS: readonly DecorationId[] = [...TOUCH_DECORATIONS, VANE_FRAME]
export const USE_DECORATION = 'usar-enfeite'
export interface DecorationNotice {
  sessionId: string
  pieceId: number
}
export const STOP_DECORATION = 0
export const TOUCH_DELAY_MS = 250
/** Only the server's placed items can play a gesture. Zero releases the sender's previous pose. */
export function canTouchDecoration(
  layout: FarmLayout,
  id: unknown,
  at: Vec2,
  slack: number,
  area: string = MAP_ID.farm,
): id is number {
  if (id === STOP_DECORATION) return true
  const piece = layout.placed.find((p) => p.id === id && p.map === area)
  return (
    !!piece &&
    TOUCH_DECORATIONS.includes(piece.frame as DecorationId) &&
    Math.hypot(at.x - piece.position.x, at.y - piece.position.y) <= PIECE_REACH_TILES + slack
  )
}
