/**
 * Writes the provisional farm map (maps/farm.tmj) and its flat placeholder ground tileset.
 *
 * Provisional on purpose: the real ground tileset (grama, terra, terra-arada) comes from asset-atelier's iso tileset
 * export, and piece footprints from atelier's manifest once it writes them. Until then this script lays the ground,
 * places the exported pieces and writes each piece's collision footprint as read from its sprite (lib/footprints.ts).
 * Run `pnpm art:export` first so the atlas is current.
 * usage: pnpm map:placeholder
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DEFAULT_SPAWN, MAP_LAYER, MAP_OBJECT_CLASS, MAP_PROPERTY, TILE_HEIGHT, TILE_WIDTH } from '@ff2/shared'
import { PNG } from 'pngjs'
import { footprintsOfAtlas } from './lib/footprints'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const MAPS_DIR = join(ROOT, 'maps')
const ATLAS_DIR = join(ROOT, 'apps/client/public/assets/atelier/phaser')
const MAP_FILE = 'farm.tmj'
const TILESET_NAME = 'placeholder-ground'
const TILESET_IMAGE = `tilesets/${TILESET_NAME}.png`

const MAP_SIZE_TILES = 40

/** Flat ground colours (from art/projeto.json's palette family), one diamond each. */
const GROUND_TILES = [
  { name: 'grass', colour: [0x8a, 0x9a, 0x48] },
  { name: 'grass-dark', colour: [0x82, 0x93, 0x44] },
  { name: 'path', colour: [0xb8, 0x9a, 0x6a] },
  { name: 'tilled', colour: [0x7a, 0x55, 0x38] },
] as const
type GroundTileName = (typeof GROUND_TILES)[number]['name']
const FIRST_GID = 1
const gidOf = (name: GroundTileName) => FIRST_GID + GROUND_TILES.findIndex((tile) => tile.name === name)

/** Where pieces stand: their foot, in tiles. */
const PLACED_PIECES: readonly (readonly [string, number, number])[] = [
  ['casa-pedra', 14, 13],
  ['casa', 30, 9],
  ['poco', 21, 11],
  ['barril', 17.4, 12.2],
  ['caixote', 17.6, 13.4],
  ['arvore', 9, 20],
  ['arvore', 26, 4],
  ['arvore', 6, 8],
  ['pinheiro', 4, 14],
  ['pinheiro', 8, 30],
  ['pinheiro', 34, 22],
  ['pinheiro', 33, 26],
  ['arbusto', 12, 19],
  ['arbusto', 20, 15],
  ['arbusto', 27, 14],
  ...[21, 22, 23, 24, 25, 26, 27].map((u) => ['cerca', u + 0.5, 17.2] as const),
]

const PATH_CELLS = (u: number, v: number) =>
  (u >= 17 && u <= 18 && v >= 15) || (v >= 15 && v <= 16 && u >= 17 && u <= 20)
const FIELD_CELLS = (u: number, v: number) => u >= 21 && u <= 27 && v >= 19 && v <= 25
const SPAWN_TILE = [18.5, 19.5] as const
const FIELD_AREA = { u: 21, v: 19, size: 7 }

function writeTileset(): void {
  const width = TILE_WIDTH * GROUND_TILES.length
  const image = new PNG({ width, height: TILE_HEIGHT })
  const pixels = image.data
  GROUND_TILES.forEach((tile, index) => {
    for (let y = 0; y < TILE_HEIGHT; y++) {
      // A 2:1 diamond: row y spans 2 * (distance from the nearest horizontal edge) pixels on each side.
      const halfSpan = (y < TILE_HEIGHT / 2 ? y + 1 : TILE_HEIGHT - y) * 2
      for (let x = TILE_WIDTH / 2 - halfSpan; x < TILE_WIDTH / 2 + halfSpan; x++) {
        const offset = (y * width + index * TILE_WIDTH + x) * 4
        pixels.set([...tile.colour, 0xff], offset)
      }
    }
  })
  mkdirSync(join(MAPS_DIR, 'tilesets'), { recursive: true })
  writeFileSync(join(MAPS_DIR, TILESET_IMAGE), PNG.sync.write(image))
}

/** A cheap deterministic hash so the grass variation is the same on every run. */
const cellNoise = (u: number, v: number) => ((u * 73856093) ^ (v * 19349663)) >>> 0

function groundData(): number[] {
  const data: number[] = []
  for (let v = 0; v < MAP_SIZE_TILES; v++) {
    for (let u = 0; u < MAP_SIZE_TILES; u++) {
      if (FIELD_CELLS(u, v)) data.push(gidOf('tilled'))
      else if (PATH_CELLS(u, v)) data.push(gidOf('path'))
      else data.push(cellNoise(u, v) % 5 === 0 ? gidOf('grass-dark') : gidOf('grass'))
    }
  }
  return data
}

let nextObjectId = 1
const toPixels = (tiles: number) => tiles * TILE_HEIGHT
const property = (name: string, value: string) => ({ name, type: 'string', value })

function pieceObjects() {
  return PLACED_PIECES.map(([piece, u, v]) => ({
    id: nextObjectId++,
    name: '',
    type: MAP_OBJECT_CLASS.piece,
    x: toPixels(u),
    y: toPixels(v),
    width: 0,
    height: 0,
    point: true,
    rotation: 0,
    visible: true,
    properties: [property(MAP_PROPERTY.piece, piece)],
  }))
}

function collisionObjects() {
  const footprints = footprintsOfAtlas(join(ATLAS_DIR, 'pecas.json'), join(ATLAS_DIR, 'pecas.png'))
  return PLACED_PIECES.map(([piece, u, v]) => {
    const footprint = footprints.get(piece)
    if (!footprint) throw new Error(`piece "${piece}" is not in the atelier atlas`)
    return {
      id: nextObjectId++,
      name: piece,
      type: '',
      x: toPixels(u + footprint.uMin),
      y: toPixels(v + footprint.vMin),
      width: toPixels(footprint.uMax - footprint.uMin),
      height: toPixels(footprint.vMax - footprint.vMin),
      rotation: 0,
      visible: true,
    }
  })
}

function objectLayer(id: number, name: string, objects: object[]) {
  return { id, name, type: 'objectgroup', draworder: 'topdown', objects, opacity: 1, visible: true, x: 0, y: 0 }
}

function writeMap(): void {
  const pieces = pieceObjects()
  const collision = collisionObjects()
  const spawn = {
    id: nextObjectId++,
    name: DEFAULT_SPAWN,
    type: MAP_OBJECT_CLASS.spawn,
    x: toPixels(SPAWN_TILE[0]),
    y: toPixels(SPAWN_TILE[1]),
    width: 0,
    height: 0,
    point: true,
    rotation: 0,
    visible: true,
  }
  const field = {
    id: nextObjectId++,
    name: 'field',
    type: MAP_OBJECT_CLASS.zone,
    x: toPixels(FIELD_AREA.u),
    y: toPixels(FIELD_AREA.v),
    width: toPixels(FIELD_AREA.size),
    height: toPixels(FIELD_AREA.size),
    rotation: 0,
    visible: true,
    properties: [property(MAP_PROPERTY.zoneKind, 'plot')],
  }
  const map = {
    type: 'map',
    version: '1.10',
    tiledversion: '1.11.0',
    orientation: 'isometric',
    renderorder: 'right-down',
    infinite: false,
    width: MAP_SIZE_TILES,
    height: MAP_SIZE_TILES,
    tilewidth: TILE_WIDTH,
    tileheight: TILE_HEIGHT,
    nextlayerid: 7,
    nextobjectid: nextObjectId,
    properties: [property('note', 'provisional map written by tools/make-placeholder-map.ts')],
    tilesets: [
      {
        firstgid: FIRST_GID,
        name: TILESET_NAME,
        image: TILESET_IMAGE,
        imagewidth: TILE_WIDTH * GROUND_TILES.length,
        imageheight: TILE_HEIGHT,
        tilewidth: TILE_WIDTH,
        tileheight: TILE_HEIGHT,
        tilecount: GROUND_TILES.length,
        columns: GROUND_TILES.length,
        margin: 0,
        spacing: 0,
      },
    ],
    layers: [
      {
        id: 1,
        name: MAP_LAYER.ground,
        type: 'tilelayer',
        width: MAP_SIZE_TILES,
        height: MAP_SIZE_TILES,
        data: groundData(),
        opacity: 1,
        visible: true,
        x: 0,
        y: 0,
      },
      objectLayer(2, MAP_LAYER.pieces, pieces),
      objectLayer(3, MAP_LAYER.collision, collision),
      objectLayer(4, MAP_LAYER.spawns, [spawn]),
      objectLayer(5, MAP_LAYER.zones, [field]),
      objectLayer(6, MAP_LAYER.doors, []),
    ],
  }
  writeFileSync(join(MAPS_DIR, MAP_FILE), `${JSON.stringify(map)}\n`)
}

writeTileset()
writeMap()
console.log(`wrote ${join(MAPS_DIR, MAP_FILE)} and ${TILESET_IMAGE}`)
