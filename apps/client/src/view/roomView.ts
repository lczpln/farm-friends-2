import { atDensity, TILE_HALF_HEIGHT, TILE_HALF_WIDTH, type GameMap } from '@ff2/shared'

/** A room's boards in tiles, without the row of its door's sill. */
export interface RoomFloor {
  width: number
  depth: number
}

/** Where the view rests in a room while it follows somebody (art px): a stretch across it, at one height. */
export interface ViewStretch {
  left: number
  right: number
  y: number
}

const ROOM_VIEW = {
  /** The wall and a little dark past the boards' left and right corners. */
  margin: atDensity(8),
  /** How far the view goes after the farmer where the whole room fits in it. */
  sway: atDensity(16),
  /** The walls stand on the far edges, so the room's middle is this much over the middle of its boards. */
  wallLift: atDensity(18),
} as const

/** The boards of a room's map: its last row is the door's, where only the sill stands. */
export const roomFloorOf = ({ widthTiles, heightTiles }: GameMap): RoomFloor => ({
  width: widthTiles,
  depth: heightTiles - 1,
})

/** How wide a room is drawn, walls and margin included (art px). */
export function roomWidth({ width, depth }: RoomFloor): number {
  return (width + depth) * TILE_HALF_WIDTH + 2 * ROOM_VIEW.margin
}

/**
 * Where a view `viewWidth` wide may look in a room drawn at `scale`: a room that fits stays about still in its middle, a
 * wider one is followed across until its end is on the view's edge.
 */
export function roomFocus(floor: RoomFloor, viewWidth: number, scale: number): ViewStretch {
  const middle = ((floor.width - floor.depth) / 2) * TILE_HALF_WIDTH * scale
  const spare = (viewWidth - roomWidth(floor) * scale) / 2
  const reach = spare < 0 ? -spare : Math.min(ROOM_VIEW.sway, spare)
  const y = (((floor.width + floor.depth) / 2) * TILE_HALF_HEIGHT - ROOM_VIEW.wallLift) * scale
  return { left: middle - reach, right: middle + reach, y }
}
