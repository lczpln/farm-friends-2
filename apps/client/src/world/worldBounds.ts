import {
  GROUND_TERRAIN,
  TILE_HALF_HEIGHT,
  TILE_HALF_WIDTH,
  vec2,
  worldToTile,
  type GameMap,
  type Ground,
} from '@ff2/shared'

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

/** The ground the runtime light falls on (WorldLighting): the rectangle cloud shadows drift across, and its sky. */
export interface LitGround {
  bounds: WorldBounds
  /** Cloud shadows are cut above this y (a screen scene's sky band ends there); none on a map. */
  shadowTop?: number
  /** A screen scene's sky band (screen y): lit by its own ramp (SKY_LIGHT_KEYS), not the world's colour. */
  sky?: { top: number; bottom: number }
  /** How much of the low sun's glow the ground takes (1 on a map). */
  glowShare?: number
  /** Whether a world point lies on grass, where a lamp's circle is weaker (`lampGrass`). */
  grassAt?: (x: number, y: number) => boolean
}

/** A map's ground: the rectangle round its diamond, and its terrain for the lamps. */
export function litGroundOfMap(map: GameMap, ground: Ground): LitGround {
  const tile = vec2()
  return {
    bounds: worldBoundsOf(map),
    grassAt: (x, y) => {
      worldToTile(x, y, tile)
      return ground.touches(Math.floor(tile.x), Math.floor(tile.y), GROUND_TERRAIN.grass)
    },
  }
}

/**
 * A screen scene's ground: the picture's rectangle below its sky band (from `skyBottom`): glowed (by `glowShare` of
 * the farm's glow) and crossed by cloud shadows; the sky band above it takes its own light.
 */
export function litGroundOfScreen(bounds: WorldBounds, skyBottom: number, glowShare: number): LitGround {
  return {
    bounds: { ...bounds, y: skyBottom, height: bounds.y + bounds.height - skyBottom },
    shadowTop: skyBottom,
    sky: { top: Math.min(bounds.y, 0), bottom: skyBottom },
    glowShare,
  }
}
