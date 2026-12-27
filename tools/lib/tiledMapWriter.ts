/**
 * Writes Tiled iso maps (.tmj) for the map tools (make-farm-map.ts, make-village-map.ts, make-mine-map.ts) with
 * @ff2/shared's `TiledMapBuilder`, reading atelier's tilesets from maps/. Run `pnpm art:export` first so both
 * tilesets are current.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  ATELIER_TILESET_DIR,
  Ground,
  GroundTileset,
  TiledMapBuilder,
  type GroundTilesetData,
  type MapTilesets,
  type TilesetFile,
} from '@ff2/shared'
import { REPO_ROOT } from './paths'

export { cellNoise, cellsOf, inRect, layCells, type CellRect, type MapTilesets, type Placed } from '@ff2/shared'

export const MAPS_DIR = join(REPO_ROOT, 'maps')
const PIECES_TILESET_FILE = join(MAPS_DIR, ATELIER_TILESET_DIR, 'pecas.tsj')
const GROUND_TILESET_FILE = join(MAPS_DIR, ATELIER_TILESET_DIR, 'chao.tsj')
const GROUND_INFO_FILE = join(REPO_ROOT, 'apps/client/public/assets/atelier/tiles/chao.json')

const readTileset = (file: string) => JSON.parse(readFileSync(file, 'utf8')) as TilesetFile

/** Atelier's tilesets as they are in maps/ now. */
export function readMapTilesets(): MapTilesets {
  return { ground: readTileset(GROUND_TILESET_FILE), pieces: readTileset(PIECES_TILESET_FILE) }
}

/** A ground of this size, laid with the exported ground tileset. */
export function newGround(width: number, height: number, fill?: string): Ground {
  const info = JSON.parse(readFileSync(GROUND_INFO_FILE, 'utf8')) as GroundTilesetData
  return new Ground(new GroundTileset(info), width, height, fill)
}

/** One map being written: add pieces, spawns, zones and doors, then write it. */
export class TiledMapWriter extends TiledMapBuilder {
  constructor(ground: Ground, note: string, tilesets = readMapTilesets()) {
    super(ground, tilesets, note)
  }

  write(file: string): void {
    const path = join(MAPS_DIR, file)
    writeFileSync(path, `${JSON.stringify(this.build())}\n`)
    console.log(`wrote ${path}: ${this.pieceCount} pieces`)
  }
}
