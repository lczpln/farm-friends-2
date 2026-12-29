import type { CollisionGrid } from '../collision/CollisionGrid'
import type { GroundPolygon } from '../collision/polygon'
import type { Vec2 } from '../iso/vector'

/** A piece of art standing on the map; `position` is its foot on the ground, in tiles. */
export interface MapPiece {
  id: number
  piece: string
  /** Decorative scenery placement. Blocks with its real footprint, yields no resources, and has no actions. */
  scenery?: boolean
  /** Only on what is tied to the farm's gate: whether to the right one of its pieces, as some are drawn for that side. */
  onRight?: boolean
  position: Vec2
  /** Where it blocks the ground, in tiles on the map (empty when it blocks nothing). */
  footprint: GroundPolygon
}

export interface MapZone {
  name: string
  kind: string
  area: GroundPolygon
}

export interface MapDoor {
  name: string
  targetMap: string
  interior?: boolean
  private?: boolean
  targetSpawn: string
  area: GroundPolygon
}

/** The game's view of a map: what scenes and the server use, never raw Tiled data. */
export interface GameMap {
  widthTiles: number
  heightTiles: number
  collision: CollisionGrid
  /** The collision layer's own blockers (tiles), without the pieces' footprints: to block the ground again. */
  blockers: GroundPolygon[]
  pieces: MapPiece[]
  /**
   * Each frame's footprint around its foot (tiles), from the map's pieces tileset: what a piece the map does not have
   * blocks where the owner places it (#257). Missing on maps built by hand in tests.
   */
  footprints?: ReadonlyMap<string, GroundPolygon>
  spawns: ReadonlyMap<string, Vec2>
  zones: MapZone[]
  doors: MapDoor[]
}
