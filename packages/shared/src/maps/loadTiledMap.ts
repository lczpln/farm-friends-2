import { CollisionGrid } from '../collision/CollisionGrid'
import type { GroundPolygon } from '../collision/polygon'
import { TILE_HEIGHT, TILE_WIDTH } from '../constants/world'
import { vec2, type Vec2 } from '../iso/vector'
import type { GameMap, MapDoor, MapPiece, MapZone } from './GameMap'
import { DEFAULT_SPAWN, ELLIPSE_POLYGON_CORNERS, MAP_LAYER, MAP_PROPERTY } from './mapSchema'
import type { TiledMap, TiledObject, TiledObjectLayer } from './tiled'
import { gidOf, readPieceTiles } from './tiledPieces'

export class MapFormatError extends Error {
  constructor(readonly problems: string[]) {
    super(`Invalid map:\n- ${problems.join('\n- ')}`)
    this.name = 'MapFormatError'
  }
}

/**
 * Turns a Tiled isometric map into the game's map model. Throws MapFormatError listing every problem found,
 * so a broken map fails loudly in CI (tools/check-maps.mjs) and not at runtime.
 */
export function loadTiledMap(tiled: TiledMap): GameMap {
  const problems: string[] = []
  if (tiled.orientation !== 'isometric') problems.push(`orientation is "${tiled.orientation}", expected "isometric"`)
  if (tiled.tilewidth !== TILE_WIDTH || tiled.tileheight !== TILE_HEIGHT) {
    problems.push(`tile is ${tiled.tilewidth}x${tiled.tileheight}, expected ${TILE_WIDTH}x${TILE_HEIGHT}`)
  }
  if (!tiled.layers.some((layer) => layer.type === 'tilelayer' && layer.name === MAP_LAYER.ground)) {
    problems.push(`no tile layer named "${MAP_LAYER.ground}"`)
  }

  // In an isometric Tiled map, object coordinates measure both ground axes in tile-height pixels.
  const toTile = (x: number, y: number): Vec2 => vec2(x / tiled.tileheight, y / tiled.tileheight)
  const areaOf = (object: TiledObject): GroundPolygon => objectArea(object, toTile)

  const collision = new CollisionGrid(tiled.width, tiled.height)
  const blockers: GroundPolygon[] = []
  for (const object of objectsOf(tiled, MAP_LAYER.collision)) {
    if (object.point) {
      problems.push(`collision object ${object.id} is a point; draw a polygon or rectangle`)
      continue
    }
    const area = areaOf(object)
    blockers.push(area)
    collision.blockPolygon(area)
  }

  // Pieces are tile objects from atelier's pieces tileset: the point is the foot, the tile names the atlas frame,
  // and the tile's footprint blocks the ground around the foot.
  const pieceTiles = readPieceTiles(tiled)
  const footprints = new Map<string, GroundPolygon>()
  for (const tile of pieceTiles.values()) if (!footprints.has(tile.frame)) footprints.set(tile.frame, tile.footprint)
  const pieces: MapPiece[] = []
  for (const object of objectsOf(tiled, MAP_LAYER.pieces)) {
    const gid = gidOf(object)
    const tile = gid === undefined ? undefined : pieceTiles.get(gid)
    if (!tile) {
      problems.push(`piece object ${object.id} is not a tile of a pieces tileset with a "${MAP_PROPERTY.frame}"`)
      continue
    }
    const position = toTile(object.x, object.y)
    // The thermometer is attached to the wall, with no footprint of its own.
    const footprint = tile.frame==='termometro'?[]:tile.footprint.map((point) => vec2(position.x + point.x, position.y + point.y))
    const scenery = object.properties?.some((p) => p.name === MAP_PROPERTY.scenery && p.value === true)
    pieces.push({ id: object.id, piece: tile.frame, position, footprint, ...(scenery && { scenery }) })
    if (footprint.length > 0) collision.blockPolygon(footprint)
  }

  const spawns = new Map<string, Vec2>()
  for (const object of objectsOf(tiled, MAP_LAYER.spawns)) {
    if (!object.name) problems.push(`spawn object ${object.id} has no name`)
    else spawns.set(object.name, toTile(object.x, object.y))
  }
  if (!spawns.has(DEFAULT_SPAWN)) problems.push(`no spawn named "${DEFAULT_SPAWN}"`)

  const zones: MapZone[] = []
  for (const object of objectsOf(tiled, MAP_LAYER.zones)) {
    const kind = stringProperty(object, MAP_PROPERTY.zoneKind)
    if (!object.name) problems.push(`zone object ${object.id} has no name`)
    if (!kind) problems.push(`zone object ${object.id} has no "${MAP_PROPERTY.zoneKind}" property`)
    if (object.name && kind) zones.push({ name: object.name, kind, area: areaOf(object) })
  }

  const doors: MapDoor[] = []
  for (const object of objectsOf(tiled, MAP_LAYER.doors)) {
    const targetMap = stringProperty(object, MAP_PROPERTY.targetMap)
    const targetSpawn = stringProperty(object, MAP_PROPERTY.targetSpawn) ?? DEFAULT_SPAWN
    if (!targetMap) problems.push(`door object ${object.id} has no "${MAP_PROPERTY.targetMap}" property`)
    else
      doors.push({
        name: object.name,
        targetMap,
        targetSpawn,
        interior: object.properties?.some((p) => p.name === MAP_PROPERTY.interior && p.value === true),
        private: object.properties?.some((p) => p.name === MAP_PROPERTY.private && p.value === true),
        area: areaOf(object),
      })
  }

  if (problems.length > 0) throw new MapFormatError(problems)
  return {
    widthTiles: tiled.width,
    heightTiles: tiled.height,
    collision,
    blockers,
    pieces,
    footprints,
    spawns,
    zones,
    doors,
  }
}

function objectsOf(tiled: TiledMap, layerName: string): TiledObject[] {
  const layer = tiled.layers.find(
    (candidate): candidate is TiledObjectLayer => candidate.type === 'objectgroup' && candidate.name === layerName,
  )
  return layer?.objects ?? []
}

function stringProperty(object: TiledObject, name: string): string | undefined {
  const value = object.properties?.find((property) => property.name === name)?.value
  return typeof value === 'string' && value.length > 0 ? value : undefined
}

function objectArea(object: TiledObject, toTile: (x: number, y: number) => Vec2): GroundPolygon {
  if (object.polygon) return object.polygon.map((point) => toTile(object.x + point.x, object.y + point.y))
  if (object.ellipse) {
    const radiusX = object.width / 2
    const radiusY = object.height / 2
    const centreX = object.x + radiusX
    const centreY = object.y + radiusY
    return Array.from({ length: ELLIPSE_POLYGON_CORNERS }, (_, corner) => {
      const angle = (corner / ELLIPSE_POLYGON_CORNERS) * Math.PI * 2
      return toTile(centreX + Math.cos(angle) * radiusX, centreY + Math.sin(angle) * radiusY)
    })
  }
  return [
    toTile(object.x, object.y),
    toTile(object.x + object.width, object.y),
    toTile(object.x + object.width, object.y + object.height),
    toTile(object.x, object.y + object.height),
  ]
}
