import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join, posix } from 'node:path'
import { PNG } from 'pngjs'
import type { AssetPack, PackFile, SheetUrls } from '../src/entities/characterPack'

const ART = 'assets/atelier/'
const PACK = ART + 'phaser/pack.json'
const RGBA = 4
// Keep photo-like or future high-colour sheets on the regular Aseprite path.
const MAX_COLOURS = 4096

type Sheet = PackFile & SheetUrls
interface Atlas {
  meta: { image?: string; size: { w: number; h: number } }
  palettes?: string[]
}

function isSheet(file: PackFile): file is Sheet {
  return (
    file.type === 'aseprite' &&
    file.key.startsWith('personagem_') &&
    !!file.textureURL?.startsWith('personagens/') &&
    file.textureURL.endsWith('.png') &&
    !!file.atlasURL?.startsWith('personagens/') &&
    file.atlasURL.endsWith('.json')
  )
}

/** `personagens/homem_morena/camisa-xadrez_azul.png` -> `camisa-xadrez`: the item, whatever its colour and skin tone. */
const itemOf = (sheet: Sheet) => posix.basename(sheet.textureURL, '.png').split('_')[0]!

function groupByItem(sheets: Sheet[]): Sheet[][] {
  const items = new Map<string, Sheet[]>()
  for (const sheet of sheets) items.set(itemOf(sheet), [...(items.get(itemOf(sheet)) ?? []), sheet])
  return [...items.values()]
}

const digest = (data: string | Buffer) => createHash('sha256').update(data).digest('hex')

/**
 * A colour in one shirt can become several different colours in the plaid shirt. Index the tuple of
 * original RGBA values at each pixel across ALL variants, including skin-tone seams and hidden RGB.
 * The index image is opaque so decoding it never premultiplies the indices.
 */
function indexPixels(images: PNG[], { w, h }: Atlas['meta']['size']) {
  if (images.some(({ width, height }) => width !== w || height !== h)) throw new Error('Character atlas size mismatch')
  const indexed = new PNG({ width: w, height: h })
  const colours = new Map<string, number>()
  const tuple = Buffer.alloc(images.length * RGBA)
  for (let i = 0; i < indexed.data.length; i += RGBA) {
    for (let n = 0; n < images.length; n++) tuple.writeUInt32LE(images[n]!.data.readUInt32LE(i), n * RGBA)
    const key = tuple.toString('latin1')
    let index = colours.get(key)
    if (index === undefined) {
      index = colours.size
      if (index === MAX_COLOURS) return undefined
      colours.set(key, index)
    }
    indexed.data.writeUInt32LE(0xff000000 + index, i)
  }
  const palettes = images.map(() => Buffer.alloc(colours.size * RGBA))
  for (const [key, index] of colours) {
    const values = Buffer.from(key, 'latin1')
    palettes.forEach((palette, n) => palette.writeUInt32LE(values.readUInt32LE(n * RGBA), index * RGBA))
  }
  return { png: PNG.sync.write(indexed), palettes: palettes.map((buffer) => buffer.toString('base64')) }
}

/**
 * Apply only to the deploy staging tree. A null replacement omits a file the rewritten pack no longer needs.
 * Leave every key in place, including bare-body aliases with the same pixels but different pivots and points.
 */
export function characterPalettes(source: string, paths: ReadonlySet<string>): Map<string, Buffer | null> {
  const changes = new Map<string, Buffer | null>()
  if (!paths.has(PACK)) return changes
  const read = (path: string) => {
    if (!paths.has(path)) throw new Error('Missing character asset: ' + path)
    return readFileSync(join(source, path))
  }
  const pack = JSON.parse(read(PACK).toString()) as AssetPack
  const files = Object.values(pack).flatMap((section) => section.files ?? [])
  const groups = new Map<string, Sheet[]>()
  const layouts = new Map<string, string>()
  for (const file of files.filter(isSheet)) {
    let layout = layouts.get(file.atlasURL)
    if (!layout) {
      const atlas = JSON.parse(read(ART + file.atlasURL).toString()) as Atlas
      delete atlas.meta.image
      layout = digest(JSON.stringify(atlas))
      layouts.set(file.atlasURL, layout)
    }
    const group = groups.get(layout) ?? []
    group.push(file)
    groups.set(layout, group)
  }

  const textures = new Map<string, string>()
  const pending = [...groups.values()]
  while (pending.length) {
    const group = pending.shift()!
    const atlasURL = group[0]!.atlasURL
    const originals = [...new Set(group.map((file) => file.textureURL))]
    if (originals.length < 2) continue
    const atlas = JSON.parse(read(ART + atlasURL).toString()) as Atlas
    const indexed = indexPixels(
      originals.map((url) => PNG.sync.read(read(ART + url))),
      atlas.meta.size,
    )
    if (!indexed) {
      // Several items of one cut (plain, plaid and striped shirts) have too many colours together: index each by itself.
      const items = groupByItem(group)
      if (items.length > 1) pending.push(...items)
      continue
    }
    const hash = digest(indexed.png)
    let path = textures.get(hash)
    if (!path) {
      path = atlasURL.replace(/\.json$/, '.indexed.png')
      if (paths.has(ART + path) || changes.has(ART + path)) throw new Error('Conflicting character asset: ' + path)
      changes.set(ART + path, indexed.png)
      textures.set(hash, path)
    }
    const textureURL = path.replace(/\.png$/, '.webp')
    atlas.meta.image = posix.relative(posix.dirname(atlasURL), textureURL)
    atlas.palettes = indexed.palettes
    for (const file of group) {
      changes.set(ART + file.textureURL, null)
      changes.set(ART + file.atlasURL, null)
      file.palette = originals.indexOf(file.textureURL)
      file.textureURL = textureURL
      file.atlasURL = atlasURL
    }
    changes.set(ART + atlasURL, Buffer.from(JSON.stringify(atlas)))
  }
  // Atelier can share a file with another sheet, including one that kept its regular image.
  for (const file of files) {
    for (const url of [file.textureURL, file.atlasURL, file.url, file.normalMap]) {
      if (url && changes.get(ART + url) === null) changes.delete(ART + url)
    }
  }
  if (changes.size) changes.set(PACK, Buffer.from(JSON.stringify(pack)))
  return changes
}
