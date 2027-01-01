import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { PNG } from 'pngjs'

const MAX_SIDE = 4096
const BORDER = 2
/** The ground shadows: the game lays each where it was drawn, so their empty rims can go. */
const SHADOW_SUFFIX = '_sombra'
interface Box {
  x: number
  y: number
  w: number
  h: number
}
interface Frame {
  frame: Box
  trimmed?: boolean
  spriteSourceSize?: Box
}
interface Row {
  width: number
  height: number
  entries: { name: string; src: Frame }[]
}

/**
 * A shadow's frame without its empty rims: atelier draws it as large as its piece, and two thirds of that is nothing.
 * The source size and the pivot stay, so it lies exactly where it did.
 */
function trimmedShadow(item: Frame, img: PNG): Frame {
  const { x, y, w, h } = item.frame
  let left = w
  let top = h
  let right = 0
  let bottom = 0
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      if (!img.data[((y + j) * img.width + x + i) * 4 + 3]) continue
      left = Math.min(left, i)
      right = Math.max(right, i + 1)
      top = Math.min(top, j)
      bottom = Math.max(bottom, j + 1)
    }
  if (right <= left) return item
  const size = { w: right - left, h: bottom - top }
  return {
    ...item,
    frame: { x: x + left, y: y + top, ...size },
    trimmed: true,
    spriteSourceSize: { x: left, y: top, ...size },
  }
}

/** Keep the painted atlas for authoring. Pack both lighting layers with identical coordinates
 * and preserve all per-piece data, including pivots and collision footprints. */
export function packLitPieces(root: string, side = MAX_SIDE) {
  const read = (name: string) => readFileSync(join(root, name))
  const write = (name: string, body: unknown) => writeFileSync(join(root, name), JSON.stringify(body))
  const manifest = 'phaser/pack.json'
  const pack = JSON.parse(read(manifest).toString()) as Record<
    string,
    {
      files?: { type: string; key: string; url?: string; textureURL?: string; normalMap?: string; atlasURL?: string }[]
    }
  >
  const files = Object.values(pack).flatMap((s) => s.files ?? [])
  const entry = files.find((f) => f.key === 'pecas_luz')
  if (!entry?.textureURL || !entry.normalMap || !entry.atlasURL) throw new Error('Expected a fresh lit atlas')
  const src = JSON.parse(read(entry.atlasURL).toString()) as { frames: Record<string, Frame> }
  const pictures = {
    image: PNG.sync.read(read(entry.textureURL)),
    normalMap: PNG.sync.read(read(entry.normalMap)),
  }
  for (const [name, item] of Object.entries(src.frames))
    if (name.endsWith(SHADOW_SUFFIX)) src.frames[name] = trimmedShadow(item, pictures.image)
  const rows: Row[] = []
  for (const [name, item] of Object.entries(src.frames).sort(
    ([, a], [, b]) => b.frame.h - a.frame.h || b.frame.w - a.frame.w,
  )) {
    const w = item.frame.w + BORDER * 2,
      h = item.frame.h + BORDER * 2
    if (w > side || h > side) throw new Error('Oversized piece ' + name)
    let row = rows.find((r) => r.width + w <= side)
    if (!row) {
      row = { width: 0, height: h, entries: [] }
      rows.push(row)
    }
    row.entries.push({ name, src: item })
    row.width += w
  }
  const pages: {
    image: string
    normalMap: string
    frames: (Frame & { filename: string })[]
    size: { w: number; h: number }
  }[] = []
  const layer = (url: string) => (pages.length ? url.replace(/\.png$/, '-' + pages.length + '.png') : url)
  for (const row of rows) {
    let page = pages.at(-1)
    if (!page || page.size.h + row.height > side) {
      page = { image: layer(entry.textureURL), normalMap: layer(entry.normalMap), frames: [], size: { w: side, h: 0 } }
      pages.push(page)
    }
    let x = BORDER
    for (const { name, src: item } of row.entries) {
      page.frames.push({ ...item, filename: name, frame: { ...item.frame, x, y: page.size.h + BORDER } })
      x += item.frame.w + 2 * BORDER
    }
    page.size.h += row.height
  }
  for (const key of ['image', 'normalMap'] as const) {
    const img = pictures[key]
    for (const page of pages) {
      const out = new PNG({ width: side, height: page.size.h, fill: true })
      for (const item of page.frames) {
        const { x, y, w, h } = src.frames[item.filename]!.frame
        PNG.bitblt(img, out, x, y, w, h, item.frame.x, item.frame.y)
      }
      writeFileSync(join(root, page[key]), PNG.sync.write(out, { filterType: 0, deflateLevel: 6, deflateStrategy: 0 }))
    }
  }
  const url = 'phaser/pecas_luz.json'
  write(url, { textures: pages })
  delete entry.textureURL
  delete entry.normalMap
  delete entry.atlasURL
  entry.type = 'multiatlas'
  entry.url = url
  writeFileSync(join(root, manifest), JSON.stringify(pack, null, 1))
  return pages.map((page) => page.size)
}
