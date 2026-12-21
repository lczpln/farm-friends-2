import { TILE_HEIGHT, TILE_WIDTH } from '../constants/world'
import type { Ground } from '../ground/Ground'
import { MAP_LAYER, MAP_OBJECT_CLASS, MAP_PROPERTY } from './mapSchema'
import type { TiledMap, TiledObject, TiledProperty } from './tiled'

/** Where the map tools keep atelier's tilesets, relative to a map in maps/. */
export const ATELIER_TILESET_DIR = 'tilesets/atelier'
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

/** A tileset file as atelier writes it (maps/tilesets/atelier/*.tsj): the fields a built map embeds. */
export interface TilesetFile {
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

/** Atelier's two tilesets a built map embeds: the ground's (`chao`) and the pieces' (`pecas`). */
export interface MapTilesets {
  ground: TilesetFile
  pieces: TilesetFile
}

export const cellsOf = ({ u0, v0, u1, v1 }: CellRect): [number, number][] => {
  const cells: [number, number][] = []
  for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) cells.push([u, v])
  return cells
}

export const inRect = (rect: CellRect, u: number, v: number) =>
  u >= rect.u0 && u <= rect.u1 && v >= rect.v0 && v <= rect.v1

/** A cheap deterministic hash so scattered decor lands the same on every build. */
export const cellNoise = (u: number, v: number) => (((u * 73856093) ^ (v * 19349663)) >>> 0) % 1000

/** Lays ground cells by terrain; three terrains never meet in a cell (atelier draws no tile there). */
export function layCells(ground: Ground, cells: readonly [number, number][], terrain: string): void {
  for (const [u, v] of cells) {
    if (!ground.setCell(u, v, terrain)) throw new Error(`cannot lay ${terrain} at ${u},${v}: three terrains meet`)
  }
}

/** In an isometric Tiled map, object coordinates measure both ground axes in tile-height pixels. */
const toPixels = (tiles: number) => tiles * TILE_HEIGHT
const property = (name: string, value: string): TiledProperty => ({ name, type: 'string', value })

/**
 * Builds a Tiled iso map in memory, the shape the game reads (`loadTiledMap`): the ground laid from terrain cells,
 * pieces as tile objects of atelier's pieces tileset (embedded, as Phaser needs), and the spawns, zones and doors.
 * The map tools write it to maps/; the trail (#337) builds one per player at run time.
 */
export class TiledMapBuilder {
  private nextObjectId = 1
  private readonly pieces: object[] = []
  private readonly collision: object[] = []
  private readonly spawns: object[] = []
  private readonly zones: object[] = []
  private readonly doors: object[] = []
  private readonly piecesFirstGid: number
  private readonly tileByFrame = new Map<string, NonNullable<TilesetFile['tiles']>[number]>()

  constructor(
    private readonly ground: Ground,
    private readonly tilesets: MapTilesets,
    private readonly note: string,
  ) {
    this.piecesFirstGid = GROUND_FIRST_GID + (tilesets.ground.tilecount ?? 0)
    for (const tile of tilesets.pieces.tiles ?? []) {
      const frame = tile.properties.find((entry) => entry.name === MAP_PROPERTY.frame)?.value
      if (frame !== undefined && !this.tileByFrame.has(frame)) this.tileByFrame.set(frame, tile)
    }
  }

  /** Whether atelier's pieces tileset has this frame. */
  hasPiece(frame: string): boolean {
    return this.tileByFrame.has(frame)
  }

  /** Keep the id of a removed piece out of use when later ids are persisted. */
  reserveObjectId(): void {
    this.nextObjectId++
  }

  addPieces(placed: readonly Placed[], options?: { scenery: boolean }): void {
    for (const piece of placed) {
      const object = this.pieceObject(piece)
      if (options?.scenery) object.properties = [{ name: MAP_PROPERTY.scenery, type: 'bool', value: true }]
      this.pieces.push(object)
    }
  }

  /** Extra blockers over whole cells (pieces block their own footprint already). */
  addCollision(rect: CellRect): void {
    this.collision.push(this.rectObject('', '', rect))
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
  addDoor(
    name: string,
    rect: CellRect,
    targetMap: string,
    targetSpawn: string,
    options: { interior?: boolean; private?: boolean } = {},
  ): void {
    this.doors.push({
      ...this.rectObject(name, MAP_OBJECT_CLASS.door, rect),
      properties: [
        property(MAP_PROPERTY.targetMap, targetMap),
        property(MAP_PROPERTY.targetSpawn, targetSpawn),
        ...Object.entries(options).map(([name, value]) => ({ name, type: 'bool', value })),
      ],
    })
  }

  /** The map built so far, in Tiled's JSON shape. */
  build(): TiledMap & Record<string, unknown> {
    const { width, height } = this.ground
    return {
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
        { id: 1, name: MAP_LAYER.ground, type: 'tilelayer', width, height, data: this.groundData(), ...shown },
        objectLayer(2, MAP_LAYER.pieces, this.pieces),
        objectLayer(3, MAP_LAYER.collision, this.collision),
        objectLayer(4, MAP_LAYER.spawns, this.spawns),
        objectLayer(5, MAP_LAYER.zones, this.zones),
        objectLayer(6, MAP_LAYER.doors, this.doors),
      ],
    } as unknown as TiledMap & Record<string, unknown> // the tilesets are atelier's files, untyped here
  }

  /** How many pieces the map has. */
  get pieceCount(): number {
    return this.pieces.length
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

  private pieceObject([frame, u, v]: Placed): TiledObject & Record<string, unknown> {
    const tile = this.tileByFrame.get(frame)
    if (!tile) throw new Error(`piece "${frame}" is not in atelier's pieces tileset; run pnpm art:export`)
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
    const { ground } = this.tilesets
    return { ...ground, firstgid: GROUND_FIRST_GID, image: `${ATELIER_TILESET_DIR}/${ground.image}` }
  }

  private embeddedPiecesTileset() {
    const { pieces } = this.tilesets
    return {
      ...pieces,
      firstgid: this.piecesFirstGid,
      tiles: pieces.tiles?.map((tile) => ({ ...tile, image: `${ATELIER_TILESET_DIR}/${tile.image}` })),
    }
  }
}

const shown = { opacity: 1, visible: true, x: 0, y: 0 }

function objectLayer(id: number, name: string, objects: object[]) {
  return { id, name, type: 'objectgroup' as const, draworder: 'topdown', objects: objects as TiledObject[], ...shown }
}
