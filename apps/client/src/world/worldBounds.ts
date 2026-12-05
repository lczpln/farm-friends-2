import { TILE_HALF_HEIGHT, TILE_HALF_WIDTH, type GameMap } from '@ff2/shared'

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
