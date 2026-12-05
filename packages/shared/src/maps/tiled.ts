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

export interface TiledMap {
  orientation: string
  width: number
  height: number
  tilewidth: number
  tileheight: number
  layers: TiledLayer[]
  properties?: TiledProperty[]
}
