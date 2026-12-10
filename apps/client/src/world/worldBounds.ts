import { TILE_HALF_HEIGHT, TILE_HALF_WIDTH, tileToWorld, vec2, type GameMap } from '@ff2/shared'

export interface WorldBounds {
  x: number
  y: number
  width: number
  height: number
}

/** The world-space rectangle that holds every ground diamond of the map. */
export function worldBoundsOf(map: GameMap): WorldBounds {
  return {
    x: -map.heightTiles * TILE_HALF_WIDTH,
    y: 0,
    width: (map.widthTiles + map.heightTiles) * TILE_HALF_WIDTH,
    height: (map.widthTiles + map.heightTiles) * TILE_HALF_HEIGHT,
  }
}

/**
 * The ground the runtime light falls on (WorldLighting): the shape the low sun's glow covers (the void beyond stays
 * black) and the rectangle cloud shadows drift across.
 */
export interface LitGround {
  outline: readonly { x: number; y: number }[]
  bounds: WorldBounds
  /** Cloud shadows are cut above this y (a screen scene's sky band ends there); none on a map. */
  shadowTop?: number
}

/** A map's ground: its diamond, and the rectangle round it. */
export function litGroundOfMap(map: GameMap): LitGround {
  const corners: [number, number][] = [
    [0, 0],
    [map.widthTiles, 0],
    [map.widthTiles, map.heightTiles],
    [0, map.heightTiles],
  ]
  return { outline: corners.map(([u, v]) => tileToWorld(u, v, vec2())), bounds: worldBoundsOf(map) }
}

/** A flat picture's ground (a screen scene): a rectangle, glowed all over, its clouds' shadows below `shadowTop`. */
export function litGroundOfRect(bounds: WorldBounds, shadowTop?: number): LitGround {
  const { x, y, width, height } = bounds
  const outline = [
    { x, y },
    { x: x + width, y },
    { x: x + width, y: y + height },
    { x, y: y + height },
  ]
  return { outline, bounds, shadowTop }
}
