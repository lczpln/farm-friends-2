/** Names the game expects in a Tiled map: layers, object classes and custom properties. */

export const MAP_LAYER = {
  ground: 'ground',
  pieces: 'pieces',
  collision: 'collision',
  spawns: 'spawns',
  zones: 'zones',
  doors: 'doors',
} as const

export const MAP_OBJECT_CLASS = {
  piece: 'piece',
  spawn: 'spawn',
  zone: 'zone',
  door: 'door',
} as const

export const MAP_PROPERTY = {
  /** On a tile of atelier's pieces tileset: the atlas frame to draw. */
  frame: 'frame',
  /** On a piece: decorative scenery even if its frame normally yields resources or has actions. */
  scenery: 'scenery',
  /** On a zone: what the zone is for (plot, shop, talk, fishing...). */
  zoneKind: 'kind',
  /** On a door: the map it leads to and the spawn there. */
  targetMap: 'map',
  interior: 'interior',
  private: 'private',
  targetSpawn: 'spawn',
} as const

/** The spawn a map is entered at when no door names one. */
export const DEFAULT_SPAWN = 'start'

/** Tiled keeps flip flags in a gid's top bits. */
export const TILED_GID_MASK = 0x1fffffff

/** Corners used to approximate a Tiled ellipse as a polygon. */
export const ELLIPSE_POLYGON_CORNERS = 12
