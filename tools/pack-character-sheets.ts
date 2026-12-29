/**
 * Trims transparent margins from every frame of atelier's character sheets (`personagens/**.{png,json}`) and packs
 * the trimmed frames tightly into compact atlases.
 *
 * Atelier exports character sheets on a fixed cell grid (e.g. 3630x2304 = 33.45 MB decoded), where >90% of pixels are
 * transparent. Pictures that share an atlas JSON in `phaser/pack.json`, and atlases that share a picture (atelier writes
 * two that are alike once), are trimmed to the union of their non-transparent pixels per frame and packed with one
 * shared layout. Body sheets drop to ~3-4 MB decoded and layer sheets even smaller while keeping every frame name
 * (`<tag> <n>`), tag, point and event intact in standard Aseprite JSON hash format (`trimmed: true`,
 * `spriteSourceSize`, `sourceSize`).
 *
 * usage: tsx tools/pack-character-sheets.ts
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PNG } from 'pngjs'
import { cutHorseFronts } from './lib/horseFront'

const MAX_ATLAS_WIDTH = 2048
const RGBA_BYTES = 4
const ALPHA_OFFSET = 3
const BYTES_PER_MB = 1_000_000
/** Target width growth factor over sqrt(totalArea) so shelf packing stays roughly square with minimal slack. */
const PACK_ASPECT_SLACK = 1.15
const PACK_FILE = 'phaser/pack.json'
const CHARACTER_PREFIX = 'personagens/'

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface AsepriteFrameEntry {
  frame: Rect
  rotated?: boolean
  trimmed?: boolean
  spriteSourceSize?: Rect
  sourceSize?: { w: number; h: number }
  duration: number
  [key: string]: unknown
}

export interface AsepriteHashSheet {
  frames: Record<string, AsepriteFrameEntry>
  meta: {
    size: { w: number; h: number }
    [key: string]: unknown
  }
}

export interface PackItem {
  id: string
  w: number
  h: number
}

export interface PackLayout {
  width: number
  height: number
  placed: Map<string, { x: number; y: number }>
}

/** Finds the tight bounding box of non-transparent pixels inside `rect` (relative to `rect`), or null if empty. */
export function trimFrame(png: PNG, rect: Rect): Rect | null {
  let minX = rect.w
  let minY = rect.h
  let maxX = -1
  let maxY = -1
  for (let dy = 0; dy < rect.h; dy++) {
    const rowOffset = (rect.y + dy) * png.width + rect.x
    for (let dx = 0; dx < rect.w; dx++) {
      if (png.data[(rowOffset + dx) * RGBA_BYTES + ALPHA_OFFSET]! > 0) {
        if (dx < minX) minX = dx
        if (dx > maxX) maxX = dx
        if (dy < minY) minY = dy
        if (dy > maxY) maxY = dy
      }
    }
  }
  if (maxX < minX) return null
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 }
}

/** Union of two tight bounding boxes inside the same frame, or null when both are empty. */
function unionRect(a: Rect | null, b: Rect | null): Rect | null {
  if (!a) return b
  if (!b) return a
  const minX = Math.min(a.x, b.x)
  const minY = Math.min(a.y, b.y)
  const maxX = Math.max(a.x + a.w, b.x + b.w)
  const maxY = Math.max(a.y + a.h, b.y + b.h)
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY }
}

/**
 * Shelf-packs `items` sorted by height descending into an atlas no wider than `maxWidth`.
 * Always reserves `(0, 0, 1, 1)` when `reserveEmptyPixel` is true so empty frames can reference a 1x1 transparent slot.
 */
export function packRects(
  items: readonly PackItem[],
  maxWidth = MAX_ATLAS_WIDTH,
  reserveEmptyPixel = false,
): PackLayout {
  const placed = new Map<string, { x: number; y: number }>()
  if (items.length === 0) {
    return { width: 1, height: 1, placed }
  }
  let totalArea = reserveEmptyPixel ? 1 : 0
  let widest = 1
  for (const item of items) {
    totalArea += item.w * item.h
    if (item.w > widest) widest = item.w
  }
  const targetWidth = Math.min(maxWidth, Math.max(widest, Math.ceil(Math.sqrt(totalArea * PACK_ASPECT_SLACK))))
  const sorted = [...items].sort((a, b) => b.h - a.h || b.w - a.w)

  const shelves: { y: number; height: number; x: number }[] = []
  let nextY = 0
  if (reserveEmptyPixel) {
    shelves.push({ y: 0, height: sorted[0]!.h, x: 1 })
    nextY = sorted[0]!.h
  }

  let outWidth = reserveEmptyPixel ? 1 : 0
  let outHeight = reserveEmptyPixel ? 1 : 0

  for (const item of sorted) {
    let chosen: { y: number; height: number; x: number } | undefined
    for (const shelf of shelves) {
      if (item.h <= shelf.height && shelf.x + item.w <= targetWidth) {
        chosen = shelf
        break
      }
    }
    if (!chosen) {
      chosen = { y: nextY, height: item.h, x: 0 }
      shelves.push(chosen)
      nextY += item.h
    }
    placed.set(item.id, { x: chosen.x, y: chosen.y })
    chosen.x += item.w
    if (chosen.x > outWidth) outWidth = chosen.x
    if (chosen.y + item.h > outHeight) outHeight = chosen.y + item.h
  }

  return { width: Math.max(1, outWidth), height: Math.max(1, outHeight), placed }
}

export interface PackedSheetGroupResult {
  pngs: PNG[]
  sheets: AsepriteHashSheet[]
  before: { width: number; height: number }
  after: { width: number; height: number }
}

export interface PackedSheetResult {
  png: PNG
  sheet: AsepriteHashSheet
  before: { width: number; height: number }
  after: { width: number; height: number }
}

/** The part of a frame that has pixels (inside the frame), and its place in the packed picture; null when it has none. */
interface KeptPart {
  part: Rect
  at: { x: number; y: number }
}

/** A frame's entry once packed. An empty frame shows the transparent pixel at the packed picture's corner. */
function packedFrame(entry: AsepriteFrameEntry, kept: KeptPart | null): AsepriteFrameEntry {
  const { w, h } = entry.sourceSize ?? entry.frame
  const packed = { ...entry, rotated: false, trimmed: true, sourceSize: { w, h } }
  if (!kept) return { ...packed, frame: { x: 0, y: 0, w: 1, h: 1 }, spriteSourceSize: { x: 0, y: 0, w: 0, h: 0 } }
  const { part, at } = kept
  // Where the frame itself already lies in its source.
  const { x, y } = entry.trimmed && entry.spriteSourceSize ? entry.spriteSourceSize : { x: 0, y: 0 }
  return {
    ...packed,
    frame: { ...at, w: part.w, h: part.h },
    spriteSourceSize: { x: x + part.x, y: y + part.y, w: part.w, h: part.h },
  }
}

/** Where a sheet cuts its picture, frame by frame. */
const cutsOf = ({ frames }: AsepriteHashSheet) =>
  JSON.stringify(Object.entries(frames).map(([name, { frame }]) => [name, frame.x, frame.y, frame.w, frame.h]))

/**
 * Trims and packs PNGs that share their atlases (recolours of one drawing, or one garment that is the same picture on
 * two characters), keeping each atlas's frame names, order, durations, tags, points, events and places in the source.
 */
export function packCharacterSheetGroup(
  sources: readonly PNG[],
  sheets: readonly AsepriteHashSheet[],
): PackedSheetGroupResult {
  const [first] = sources
  const [shared] = sheets
  if (!first || !shared) throw new Error('packCharacterSheetGroup requires at least one PNG and one atlas')
  if (sheets.some((sheet) => cutsOf(sheet) !== cutsOf(shared)))
    throw new Error('atlases that share a picture cut it differently')
  const cells = Object.entries(shared.frames).map(([name, { frame }]) => ({
    name,
    frame,
    part: sources.reduce<Rect | null>((box, source) => unionRect(box, trimFrame(source, frame)), null),
  }))

  const items = cells.flatMap(({ name, part }) => (part ? [{ id: name, w: part.w, h: part.h }] : []))
  const layout = packRects(items, MAX_ATLAS_WIDTH, items.length < cells.length)
  const pngs = sources.map((source) => {
    const out = new PNG({ width: layout.width, height: layout.height })
    out.data.fill(0)
    for (const { name, frame, part } of cells) {
      if (!part) continue
      const at = layout.placed.get(name)!
      for (let row = 0; row < part.h; row++) {
        const from = ((frame.y + part.y + row) * source.width + frame.x + part.x) * RGBA_BYTES
        const to = ((at.y + row) * out.width + at.x) * RGBA_BYTES
        source.data.copy(out.data, to, from, from + part.w * RGBA_BYTES)
      }
    }
    return out
  })

  const keptOf = new Map(cells.map(({ name, part }) => [name, part && { part, at: layout.placed.get(name)! }]))
  return {
    pngs,
    sheets: sheets.map((sheet) => ({
      ...sheet,
      frames: Object.fromEntries(
        Object.entries(sheet.frames).map(([name, entry]) => [name, packedFrame(entry, keptOf.get(name) ?? null)]),
      ),
      meta: { ...sheet.meta, size: { w: layout.width, h: layout.height } },
    })),
    before: { width: first.width, height: first.height },
    after: { width: layout.width, height: layout.height },
  }
}

/** Convenience wrapper for packing a single PNG + JSON sheet. */
export function packCharacterSheet(source: PNG, sheet: AsepriteHashSheet): PackedSheetResult {
  const { pngs, sheets, before, after } = packCharacterSheetGroup([source], [sheet])
  return { png: pngs[0]!, sheet: sheets[0]!, before, after }
}

interface PackFileEntry {
  type?: string
  textureURL?: string
  atlasURL?: string
}

export interface PackSheetsSummary {
  atlases: number
  pngs: number
  totalBeforeMb: number
  totalAfterMb: number
  maxAfterMb: number
  largestSheet: string
}

/** The drawn ET's approved cell excludes Atelier's automatic transparent border.
 * The packed pixels stay untouched. Restore the drawing's local coordinates around its foot. */
function restoreVisitorCell(sheet: AsepriteHashSheet): void {
  const pivot = sheet.meta.pivot as { x: number; y: number }
  const foot = { x: 31, y: 48 }
  const cell = { w: 64, h: 64 }
  for (const entry of Object.values(sheet.frames)) {
    const rect = entry.spriteSourceSize!
    rect.x += foot.x - pivot.x
    rect.y += foot.y - pivot.y
    if (rect.x < 0 || rect.y < 0 || rect.x + rect.w > cell.w || rect.y + rect.h > cell.h)
      throw new Error('ET Bilu no longer fits its 64px cell')
    entry.sourceSize = cell
  }
  sheet.meta.pivot = foot
}

/** Trims and packs every character sheet referenced in `clientAssetsDir/phaser/pack.json` in place. */
export function packCharacterSheets(clientAssetsDir: string): PackSheetsSummary {
  const pack = JSON.parse(readFileSync(join(clientAssetsDir, PACK_FILE), 'utf8')) as Record<
    string,
    { files?: PackFileEntry[] }
  >
  // Build connected components across textureURL <-> atlasURL so a PNG shared by two atlases (e.g. homem.png used by
  // both homem.json and homem/corpo.json) is packed exactly once and every atlas pointing to it gets the packed layout.
  const texToAtlases = new Map<string, Set<string>>()
  const atlasToTexes = new Map<string, Set<string>>()
  for (const section of Object.values(pack)) {
    for (const file of section.files ?? []) {
      if (
        file.type === 'aseprite' &&
        file.textureURL?.startsWith(CHARACTER_PREFIX) &&
        file.atlasURL?.startsWith(CHARACTER_PREFIX)
      ) {
        const aSet = texToAtlases.get(file.textureURL) ?? new Set<string>()
        aSet.add(file.atlasURL)
        texToAtlases.set(file.textureURL, aSet)
        const tSet = atlasToTexes.get(file.atlasURL) ?? new Set<string>()
        tSet.add(file.textureURL)
        atlasToTexes.set(file.atlasURL, tSet)
      }
    }
  }

  const visitedAtlases = new Set<string>()
  const components: { atlases: string[]; textures: string[] }[] = []
  for (const startAtlas of [...atlasToTexes.keys()].sort()) {
    if (visitedAtlases.has(startAtlas)) continue
    const compAtlases = new Set<string>()
    const compTextures = new Set<string>()
    const queue = [startAtlas]
    while (queue.length > 0) {
      const atlas = queue.pop()!
      if (visitedAtlases.has(atlas)) continue
      visitedAtlases.add(atlas)
      compAtlases.add(atlas)
      for (const tex of atlasToTexes.get(atlas) ?? []) {
        compTextures.add(tex)
        for (const nextAtlas of texToAtlases.get(tex) ?? []) {
          if (!visitedAtlases.has(nextAtlas)) queue.push(nextAtlas)
        }
      }
    }
    components.push({ atlases: [...compAtlases].sort(), textures: [...compTextures].sort() })
  }

  let atlases = 0
  let pngs = 0
  let totalBeforeBytes = 0
  let totalAfterBytes = 0
  let maxAfterBytes = 0
  let largestSheet = ''

  for (const comp of components) {
    const atlasPaths = comp.atlases.map((url) => join(clientAssetsDir, url)).filter((p) => existsSync(p))
    const texturePaths = comp.textures.map((url) => join(clientAssetsDir, url)).filter((p) => existsSync(p))
    if (atlasPaths.length === 0 || texturePaths.length === 0) continue

    const atlasSheets = atlasPaths.map((path) => JSON.parse(readFileSync(path, 'utf8')) as AsepriteHashSheet)
    const sources = texturePaths.map((path) => PNG.sync.read(readFileSync(path)))
    for (const source of sources) cutHorseFronts(source, atlasSheets[0]!)
    const packed = packCharacterSheetGroup(sources, atlasSheets)
    const visitor = atlasPaths.indexOf(join(clientAssetsDir, 'personagens/et-bilu.json'))
    if (visitor >= 0) restoreVisitorCell(packed.sheets[visitor]!)
    texturePaths.forEach((path, i) => writeFileSync(path, PNG.sync.write(packed.pngs[i]!)))
    atlasPaths.forEach((path, i) => writeFileSync(path, `${JSON.stringify(packed.sheets[i]!)}\n`))

    const beforeBytes = packed.before.width * packed.before.height * RGBA_BYTES
    const afterBytes = packed.after.width * packed.after.height * RGBA_BYTES
    totalBeforeBytes += beforeBytes * texturePaths.length
    totalAfterBytes += afterBytes * texturePaths.length
    if (afterBytes > maxAfterBytes) {
      maxAfterBytes = afterBytes
      largestSheet = comp.atlases[0]!.slice(CHARACTER_PREFIX.length)
    }
    atlases += atlasPaths.length
    pngs += texturePaths.length
  }

  return {
    atlases,
    pngs,
    totalBeforeMb: totalBeforeBytes / BYTES_PER_MB,
    totalAfterMb: totalAfterBytes / BYTES_PER_MB,
    maxAfterMb: maxAfterBytes / BYTES_PER_MB,
    largestSheet,
  }
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
  const clientAssetsDir = join(root, 'apps/client/public/assets/atelier')
  const summary = packCharacterSheets(clientAssetsDir)
  console.log(
    `packed ${summary.pngs} character PNGs across ${summary.atlases} atlases: ${summary.totalBeforeMb.toFixed(1)} MB -> ${summary.totalAfterMb.toFixed(1)} MB decoded (largest: ${summary.largestSheet} at ${summary.maxAfterMb.toFixed(2)} MB)`,
  )
}
