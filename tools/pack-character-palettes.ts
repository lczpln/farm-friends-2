/**
 * Stores the character sheets as one index picture per layout plus a palette per colour and skin tone, with exactly the
 * same pixels (Lucas 2026-12-24): one shirt in 16 colours on 5 skins is one picture, not 80. Part of `pnpm art:export`,
 * after `packCharacterSheets`; the game puts the colours back in `entities/characterPalette.ts`.
 */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, posix } from 'node:path'
import { PNG } from 'pngjs'
import type { AssetPack, PackFile, SheetUrls } from '../apps/client/src/entities/characterPack'

const PACK = 'phaser/pack.json'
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
 * Indexes the sheets listed in `clientAssetsDir/phaser/pack.json` in place and removes the pictures and atlases no file
 * needs any more. Sheets already indexed are left alone. Every key stays, including bare-body aliases with the same
 * pixels but different pivots and points.
 */
export function packCharacterPalettes(clientAssetsDir: string): { sheets: number; pictures: number } {
  const at = (path: string) => join(clientAssetsDir, path)
  const pack = JSON.parse(readFileSync(at(PACK), 'utf8')) as AssetPack
  const files = Object.values(pack).flatMap((section) => section.files ?? [])
  const groups = new Map<string, Sheet[]>()
  const layouts = new Map<string, string>()
  for (const file of files.filter(isSheet)) {
    if (file.palette !== undefined) continue
    let layout = layouts.get(file.atlasURL)
    if (!layout) {
      const atlas = JSON.parse(readFileSync(at(file.atlasURL), 'utf8')) as Atlas
      delete atlas.meta.image
      layout = digest(JSON.stringify(atlas))
      layouts.set(file.atlasURL, layout)
    }
    groups.set(layout, [...(groups.get(layout) ?? []), file])
  }

  const pictures = new Map<string, string>()
  const replaced = new Set<string>()
  let sheets = 0
  const pending = [...groups.values()]
  while (pending.length) {
    const group = pending.shift()!
    const atlasURL = group[0]!.atlasURL
    const originals = [...new Set(group.map((file) => file.textureURL))]
    if (originals.length < 2) continue
    const atlas = JSON.parse(readFileSync(at(atlasURL), 'utf8')) as Atlas
    const indexed = indexPixels(
      originals.map((url) => PNG.sync.read(readFileSync(at(url)))),
      atlas.meta.size,
    )
    if (!indexed) {
      // Several items of one cut (plain, plaid and striped shirts) have too many colours together: index each by itself.
      const items = groupByItem(group)
      if (items.length > 1) pending.push(...items)
      continue
    }
    const hash = digest(indexed.png)
    let textureURL = pictures.get(hash)
    if (!textureURL) {
      textureURL = atlasURL.replace(/\.json$/, '.indexed.png')
      if (existsSync(at(textureURL))) throw new Error('Conflicting character asset: ' + textureURL)
      writeFileSync(at(textureURL), indexed.png)
      pictures.set(hash, textureURL)
    }
    atlas.meta.image = posix.relative(posix.dirname(atlasURL), textureURL)
    atlas.palettes = indexed.palettes
    for (const file of group) {
      replaced.add(file.textureURL).add(file.atlasURL)
      file.palette = originals.indexOf(file.textureURL)
      file.textureURL = textureURL
      file.atlasURL = atlasURL
    }
    sheets += group.length
    writeFileSync(at(atlasURL), `${JSON.stringify(atlas)}\n`)
  }
  // Atelier can share a file with another sheet, including one that kept its regular picture.
  const used = new Set(files.flatMap((file) => [file.textureURL, file.atlasURL, file.url, file.normalMap].flat()))
  for (const path of replaced) if (!used.has(path)) rmSync(at(path))
  writeFileSync(at(PACK), JSON.stringify(pack, null, 1))
  return { sheets, pictures: pictures.size }
}
