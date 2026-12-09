/**
 * Writes Tiled iso maps (.tmj) for the map tools (make-farm-map.ts, make-village-map.ts): the ground laid from
 * terrain cells through @ff2/shared's Ground, pieces as tile objects of atelier's pieces tileset (embedded, as Phaser
 * needs), and the spawns, zones and doors the game reads. Run `pnpm art:export` first so both tilesets are current.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  Ground,
  GroundTileset,
  MAP_LAYER,
  MAP_OBJECT_CLASS,
  MAP_PROPERTY,
  TILE_HEIGHT,
  TILE_WIDTH,
  type GroundTilesetData,
} from '@ff2/shared'
import { REPO_ROOT } from './paths'

export const MAPS_DIR = join(REPO_ROOT, 'maps')
const TILESET_DIR = 'tilesets/atelier'
const PIECES_TILESET_FILE = join(MAPS_DIR, TILESET_DIR, 'pecas.tsj')
const GROUND_TILESET_FILE = join(MAPS_DIR, TILESET_DIR, 'chao.tsj')
const GROUND_INFO_FILE = join(REPO_ROOT, 'apps/client/public/assets/atelier/tiles/chao.json')
const GROUND_FIRST_GID = 1
/** Layer ids are fixed: ground, pieces, collision, spawns, zones, doors. */
const NEXT_LAYER_ID = 7

/** A rectangle of cells, inclusive. */
export interface CellRect {
  u0: number
  v0: number
  u1: number
  v1: number
}

/** A piece standing on the map: its atlas frame and its foot, in tiles. */
export type Placed = readonly [frame: string, u: number, v: number]

export const cellsOf = ({ u0, v0, u1, v1 }: CellRect): [number, number][] => {
  const cells: [number, number][] = []
  for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) cells.push([u, v])
  return cells
}

export const inRect = (rect: CellRect, u: number, v: number) =>
  u >= rect.u0 && u <= rect.u1 && v >= rect.v0 && v <= rect.v1

/** A cheap deterministic hash so scattered decor lands the same on every run. */
export const cellNoise = (u: number, v: number) => (((u * 73856093) ^ (v * 19349663)) >>> 0) % 1000

/** In an isometric Tiled map, object coordinates measure both ground axes in tile-height pixels. */
const toPixels = (tiles: number) => tiles * TILE_HEIGHT
const property = (name: string, value: string) => ({ name, type: 'string', value })

interface TilesetFile {
  tilecount?: number
  tiles?: {
    id: number
    image: string
    imagewidth: number
    imageheight: number
    properties: { name: string; value: string }[]
  }[]
  image?: string
  [key: string]: unknown
}

const readTileset = (file: string) => JSON.parse(readFileSync(file, 'utf8')) as TilesetFile

/** Lays ground cells by terrain; three terrains never meet in a cell (atelier draws no tile there). */
export function newGround(width: number, height: number): Ground {
  const info = JSON.parse(readFileSync(GROUND_INFO_FILE, 'utf8')) as GroundTilesetData
  return new Ground(new GroundTileset(info), width, height)
}

export function layCells(ground: Ground, cells: readonly [number, number][], terrain: string): void {
  for (const [u, v] of cells) {
    if (!ground.setCell(u, v, terrain)) throw new Error(`cannot lay ${terrain} at ${u},${v}: three terrains meet`)
  }
}

/** One map being written: add pieces, spawns, zones and doors, then write it. */
export class TiledMapWriter {
  private nextObjectId = 1
  private readonly pieces: object[] = []
  private readonly collision: object[] = []
  private readonly spawns: object[] = []
  private readonly zones: object[] = []
  private readonly doors: object[] = []
  private readonly groundTileset = readTileset(GROUND_TILESET_FILE)
  private readonly piecesTileset = readTileset(PIECES_TILESET_FILE)
  private readonly piecesFirstGid = GROUND_FIRST_GID + (this.groundTileset.tilecount ?? 0)

  constructor(
    private readonly ground: Ground,
    private readonly note: string,
  ) {}

  addPieces(placed: readonly Placed[]): void {
    for (const piece of placed) this.pieces.push(this.pieceObject(piece))
  }

  /** Extra blockers over whole cells (pieces block their own footprint already). */
  addCollision(rect: CellRect): void {
    this.collision.push(this.rectObject('', '', rect))
  }

  /** An extra round blocker centred on (u, v) tiles, such as a pond's water. */
  addCollisionEllipse(name: string, u: number, v: number, radiusTiles: number): void {
    this.collision.push({
      id: this.nextObjectId++,
      name,
      type: '',
      x: toPixels(u - radiusTiles),
      y: toPixels(v - radiusTiles),
      width: toPixels(2 * radiusTiles),
      height: toPixels(2 * radiusTiles),
      ellipse: true,
      rotation: 0,
      visible: true,
    })
  }

  addSpawn(name: string, u: number, v: number): void {
    this.spawns.push({
      id: this.nextObjectId++,
      name,
      type: MAP_OBJECT_CLASS.spawn,
      x: toPixels(u),
      y: toPixels(v),
      width: 0,
      height: 0,
      point: true,
      rotation: 0,
      visible: true,
    })
  }

  /** A zone over whole cells: what the ground there is for (plot, shop, talk...). */
  addZone(name: string, kind: string, rect: CellRect): void {
    this.zones.push({
      ...this.rectObject(name, MAP_OBJECT_CLASS.zone, rect),
      properties: [property(MAP_PROPERTY.zoneKind, kind)],
    })
  }

  /** A door over whole cells: walking through it leads to a spawn of another map. */
  addDoor(name: string, rect: CellRect, targetMap: string, targetSpawn: string): void {
    this.doors.push({
      ...this.rectObject(name, MAP_OBJECT_CLASS.door, rect),
      properties: [property(MAP_PROPERTY.targetMap, targetMap), property(MAP_PROPERTY.targetSpawn, targetSpawn)],
    })
  }

  write(file: string): void {
    const { width, height } = this.ground
    const map = {
      type: 'map',
      version: '1.10',
      tiledversion: '1.11.0',
      orientation: 'isometric',
      renderorder: 'right-down',
      infinite: false,
      width,
      height,
      tilewidth: TILE_WIDTH,
      tileheight: TILE_HEIGHT,
      nextlayerid: NEXT_LAYER_ID,
      nextobjectid: this.nextObjectId,
      properties: [property('note', this.note)],
      tilesets: [this.embeddedGroundTileset(), this.embeddedPiecesTileset()],
      layers: [
        {
          id: 1,
          name: MAP_LAYER.ground,
          type: 'tilelayer',
          width,
          height,
          data: this.groundData(),
          opacity: 1,
          visible: true,
          x: 0,
          y: 0,
        },
        objectLayer(2, MAP_LAYER.pieces, this.pieces),
        objectLayer(3, MAP_LAYER.collision, this.collision),
        objectLayer(4, MAP_LAYER.spawns, this.spawns),
        objectLayer(5, MAP_LAYER.zones, this.zones),
        objectLayer(6, MAP_LAYER.doors, this.doors),
      ],
    }
    const path = join(MAPS_DIR, file)
    writeFileSync(path, `${JSON.stringify(map)}\n`)
    console.log(`wrote ${path}: ${this.pieces.length} pieces`)
  }

  private rectObject(name: string, type: string, rect: CellRect) {
    return {
      id: this.nextObjectId++,
      name,
      type,
      x: toPixels(rect.u0),
      y: toPixels(rect.v0),
      width: toPixels(rect.u1 - rect.u0 + 1),
      height: toPixels(rect.v1 - rect.v0 + 1),
      rotation: 0,
      visible: true,
    }
  }

  private groundData(): number[] {
    const data: number[] = []
    for (let v = 0; v < this.ground.height; v++) {
      for (let u = 0; u < this.ground.width; u++) {
        const tile = this.ground.tileAt(u, v)
        if (tile < 0) throw new Error(`no ground tile for cell ${u},${v}`)
        data.push(GROUND_FIRST_GID + tile)
      }
    }
    return data
  }

  private pieceTile(frame: string) {
    const tile = this.piecesTileset.tiles?.find((candidate) =>
      candidate.properties.some((entry) => entry.name === MAP_PROPERTY.frame && entry.value === frame),
    )
    if (!tile) throw new Error(`piece "${frame}" is not in atelier's pieces tileset; run pnpm art:export`)
    return tile
  }

  private pieceObject([frame, u, v]: Placed) {
    const tile = this.pieceTile(frame)
    return {
      id: this.nextObjectId++,
      name: '',
      type: MAP_OBJECT_CLASS.piece,
      gid: this.piecesFirstGid + tile.id,
      x: toPixels(u),
      y: toPixels(v),
      width: tile.imagewidth,
      height: tile.imageheight,
      rotation: 0,
      visible: true,
    }
  }

  /** Image paths in a tileset are relative to it; in the map they are relative to the map. */
  private embeddedGroundTileset() {
    return { ...this.groundTileset, firstgid: GROUND_FIRST_GID, image: `${TILESET_DIR}/${this.groundTileset.image}` }
  }

  private embeddedPiecesTileset() {
    return {
      ...this.piecesTileset,
      firstgid: this.piecesFirstGid,
      tiles: this.piecesTileset.tiles?.map((tile) => ({ ...tile, image: `${TILESET_DIR}/${tile.image}` })),
    }
  }
}

function objectLayer(id: number, name: string, objects: object[]) {
  return { id, name, type: 'objectgroup', draworder: 'topdown', objects, opacity: 1, visible: true, x: 0, y: 0 }
}
