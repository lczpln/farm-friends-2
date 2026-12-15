/**
 * Repacks atelier's sparse ground tileset (`chao.png` + `chao.json` + Tiled `chao.tsj`/`chao.tsx`/`chao.tmj`) into a
 * dense grid with zero empty rows/columns.
 *
 * Atelier lays out each terrain transition row at 14 tiles wide under a 48-tile solid row, leaving ~70% of the PNG
 * empty (3072x2624 = 30.75 MB VRAM). Packing the 1,184 actual tiles into 32x37 (2048x1184) cuts VRAM to 9.25 MB with
 * identical pixels.
 *
 * usage: tsx tools/pack-ground-tileset.ts
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PNG } from 'pngjs'

const MAX_TEXTURE_WIDTH = 2048
const RGBA_BYTES = 4
const TILED_GID_MASK = 0x1fffffff

export interface GroundTileEntry {
  index: number
  col: number
  row: number
  [key: string]: unknown
}

export interface GroundInfoFile {
  tileArt: [number, number]
  columns: number
  rows: number
  tiles: GroundTileEntry[]
  [key: string]: unknown
}

interface WangSet {
  colors?: { tile: number; [key: string]: unknown }[]
  wangtiles?: { tileid: number; [key: string]: unknown }[]
  [key: string]: unknown
}

interface TiledTilesetJson {
  imagewidth: number
  imageheight: number
  tilewidth: number
  tileheight: number
  tilecount: number
  columns: number
  wangsets?: WangSet[]
  [key: string]: unknown
}

export interface PackPlan {
  columns: number
  rows: number
  width: number
  height: number
  /** Maps old tile id (`oldRow * oldCols + oldCol`) to new tile id (`newRow * newCols + newCol`). */
  idMap: Map<number, number>
}

/** Chooses a dense column count that keeps the packed PNG width <= 2048 px. */
export function choosePackedColumns(tileCount: number, tileWidth: number): number {
  const maxCols = Math.max(1, Math.floor(MAX_TEXTURE_WIDTH / tileWidth))
  return Math.min(maxCols, Math.max(1, tileCount))
}

/** Builds the tile-id remapping for packing `tiles` densely into `columns` columns. */
export function buildPackPlan(
  info: GroundInfoFile,
  columns = choosePackedColumns(info.tiles.length, info.tileArt[0]),
): PackPlan {
  const [tileWidth, tileHeight] = info.tileArt
  const rows = Math.ceil(info.tiles.length / columns)
  const idMap = new Map<number, number>()
  for (let i = 0; i < info.tiles.length; i++) {
    const tile = info.tiles[i]!
    const oldId = tile.row * info.columns + tile.col
    idMap.set(oldId, i)
  }
  return { columns, rows, width: columns * tileWidth, height: rows * tileHeight, idMap }
}

/** Copies each tile's RGBA rectangle from its old slot into its new dense slot. */
export function repackPng(source: PNG, info: GroundInfoFile, plan: PackPlan): PNG {
  const [tileWidth, tileHeight] = info.tileArt
  const out = new PNG({ width: plan.width, height: plan.height })
  out.data.fill(0)
  for (let i = 0; i < info.tiles.length; i++) {
    const tile = info.tiles[i]!
    const srcX = tile.col * tileWidth
    const srcY = tile.row * tileHeight
    const dstX = (i % plan.columns) * tileWidth
    const dstY = Math.floor(i / plan.columns) * tileHeight
    for (let y = 0; y < tileHeight; y++) {
      const srcStart = ((srcY + y) * source.width + srcX) * RGBA_BYTES
      const dstStart = ((dstY + y) * out.width + dstX) * RGBA_BYTES
      source.data.copy(out.data, dstStart, srcStart, srcStart + tileWidth * RGBA_BYTES)
    }
  }
  return out
}

function remapTilesetJson(tsj: TiledTilesetJson, plan: PackPlan): TiledTilesetJson {
  const remapId = (id: number) => plan.idMap.get(id) ?? id
  return {
    ...tsj,
    imagewidth: plan.width,
    imageheight: plan.height,
    tilecount: plan.columns * plan.rows,
    columns: plan.columns,
    wangsets: tsj.wangsets?.map((ws) => ({
      ...ws,
      colors: ws.colors?.map((c) => ({ ...c, tile: remapId(c.tile) })),
      wangtiles: ws.wangtiles?.map((wt) => ({ ...wt, tileid: remapId(wt.tileid) })),
    })),
  }
}

function remapTsx(xml: string, plan: PackPlan): string {
  const remapId = (raw: string) => String(plan.idMap.get(Number(raw)) ?? Number(raw))
  return xml
    .replace(/tilecount="\d+"/, `tilecount="${plan.columns * plan.rows}"`)
    .replace(/columns="\d+"/, `columns="${plan.columns}"`)
    .replace(/(<image\b[^>]*\bwidth=")\d+("[^>]*\bheight=")\d+(")/, `$1${plan.width}$2${plan.height}$3`)
    .replace(
      /(<wangcolor\b[^>]*\btile=")(\d+)(")/g,
      (_m, pre: string, id: string, post: string) => `${pre}${remapId(id)}${post}`,
    )
    .replace(
      /(<wangtile\b[^>]*\btileid=")(\d+)(")/g,
      (_m, pre: string, id: string, post: string) => `${pre}${remapId(id)}${post}`,
    )
}

export interface PackPaths {
  clientTilesDir: string
  mapsTilesetDir: string
}

/** Repacks the exported `chao` ground tileset in place across the client and Tiled maps directories. */
export function packGroundTileset({ clientTilesDir, mapsTilesetDir }: PackPaths): {
  before: { width: number; height: number }
  after: { width: number; height: number }
} {
  const infoPath = join(clientTilesDir, 'chao.json')
  const pngPath = join(clientTilesDir, 'chao.png')
  const info = JSON.parse(readFileSync(infoPath, 'utf8')) as GroundInfoFile
  const source = PNG.sync.read(readFileSync(pngPath))
  const before = { width: source.width, height: source.height }

  const plan = buildPackPlan(info)
  const packed = repackPng(source, info, plan)
  const packedBuffer = PNG.sync.write(packed)

  const nextInfo: GroundInfoFile = {
    ...info,
    columns: plan.columns,
    rows: plan.rows,
    tiles: info.tiles.map((tile, i) => ({
      ...tile,
      col: i % plan.columns,
      row: Math.floor(i / plan.columns),
    })),
  }

  writeFileSync(pngPath, packedBuffer)
  writeFileSync(infoPath, `${JSON.stringify(nextInfo, null, 1)}\n`)

  const tmjPath = join(clientTilesDir, 'chao.tmj')
  if (existsSync(tmjPath)) {
    const tmj = JSON.parse(readFileSync(tmjPath, 'utf8')) as {
      tilesets?: (TiledTilesetJson & { firstgid: number })[]
      layers?: { data?: number[]; [key: string]: unknown }[]
    }
    const firstGid = tmj.tilesets?.[0]?.firstgid ?? 1
    if (tmj.tilesets?.[0]) {
      tmj.tilesets[0] = { ...remapTilesetJson(tmj.tilesets[0], plan), firstgid: firstGid }
    }
    if (tmj.layers) {
      for (const layer of tmj.layers) {
        if (!Array.isArray(layer.data)) continue
        layer.data = layer.data.map((gid) => {
          const flags = gid & ~TILED_GID_MASK
          const bare = gid & TILED_GID_MASK
          if (bare < firstGid) return gid
          const mapped = plan.idMap.get(bare - firstGid)
          return mapped === undefined ? gid : flags | (firstGid + mapped)
        })
      }
    }
    writeFileSync(tmjPath, `${JSON.stringify(tmj, null, 1)}\n`)
  }

  const mapsPngPath = join(mapsTilesetDir, 'chao.png')
  if (existsSync(mapsPngPath)) writeFileSync(mapsPngPath, packedBuffer)

  const tsjPath = join(mapsTilesetDir, 'chao.tsj')
  if (existsSync(tsjPath)) {
    const tsj = JSON.parse(readFileSync(tsjPath, 'utf8')) as TiledTilesetJson
    writeFileSync(tsjPath, `${JSON.stringify(remapTilesetJson(tsj, plan), null, 1)}\n`)
  }

  const tsxPath = join(mapsTilesetDir, 'chao.tsx')
  if (existsSync(tsxPath)) {
    writeFileSync(tsxPath, remapTsx(readFileSync(tsxPath, 'utf8'), plan))
  }

  return { before, after: { width: plan.width, height: plan.height } }
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
  const result = packGroundTileset({
    clientTilesDir: join(root, 'apps/client/public/assets/atelier/tiles'),
    mapsTilesetDir: join(root, 'maps/tilesets/atelier'),
  })
  const mb = (w: number, h: number) => ((w * h * RGBA_BYTES) / (1024 * 1024)).toFixed(2)
  console.log(
    `packed chao.png: ${result.before.width}x${result.before.height} (${mb(result.before.width, result.before.height)} MB) -> ${result.after.width}x${result.after.height} (${mb(result.after.width, result.after.height)} MB)`,
  )
}
