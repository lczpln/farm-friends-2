/** The subset of Tiled's JSON map format (.tmj) the game reads. https://doc.mapeditor.org/en/stable/reference/json-map-format/ */

export interface TiledProperty {
  name: string
  type: string
  value: string | number | boolean
}

export interface TiledPoint {
  x: number
  y: number
}

export interface TiledObject {
  id: number
  name: string
  /** Tiled 1.9+ may write the class as `class` instead of `type`. */
  type?: string
  class?: string
  x: number
  y: number
  width: number
  height: number
  point?: boolean
  ellipse?: boolean
  polygon?: TiledPoint[]
  gid?: number
  properties?: TiledProperty[]
}

export interface TiledTileLayer {
  type: 'tilelayer'
  name: string
  width: number
  height: number
  data: number[]
}

export interface TiledObjectLayer {
  type: 'objectgroup'
  name: string
  objects: TiledObject[]
}

export type TiledLayer = TiledTileLayer | TiledObjectLayer | { type: 'group' | 'imagelayer'; name: string }

/** A tile of an image-collection tileset (atelier's pieces tileset): its properties and collision shapes. */
export interface TiledTile {
  id: number
  image?: string
  imagewidth?: number
  imageheight?: number
  properties?: TiledProperty[]
  objectgroup?: { objects: TiledObject[] }
}

/** An embedded tileset (Phaser and this loader need tilesets embedded in the map). */
export interface TiledTileset {
  firstgid: number
  name: string
  /** Where a tile object's point sits on its image: atelier's pieces use `bottom` (the point is the foot). */
  objectalignment?: string
  tiles?: TiledTile[]
}

export interface TiledMap {
  orientation: string
  width: number
  height: number
  tilewidth: number
  tileheight: number
  layers: TiledLayer[]
  tilesets?: TiledTileset[]
  properties?: TiledProperty[]
}
