/**
 * Exports the art project with asset-atelier, copies the Phaser files the game loads into the client and the Tiled
 * pieces tileset into maps/ (where map makers place pieces).
 * usage: pnpm art:export [--mlab ../asset-atelier/mlab.mjs]
 * Pull asset-atelier's main before running it (CLAUDE.md): the engine is never vendored here.
 */
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const ART_DIR = join(ROOT, 'art')
const EXPORT_DIR = join(ART_DIR, 'export')
const CLIENT_ASSETS_DIR = join(ROOT, 'apps/client/public/assets/atelier')
/** Atelier's Tiled tileset of the pieces (images + footprints), for placing pieces in Tiled. */
const TILED_EXPORT_DIR = join(EXPORT_DIR, 'tiled')
const MAPS_TILESET_DIR = join(ROOT, 'maps/tilesets/atelier')
const PACK_FILE = 'phaser/pack.json'

interface PackFile {
  url?: string | string[]
  textureURL?: string
  atlasURL?: string
  normalMap?: string
}

const mlabFlag = process.argv.indexOf('--mlab')
const mlab = resolve(mlabFlag >= 0 ? process.argv[mlabFlag + 1]! : join(ROOT, '../asset-atelier/mlab.mjs'))

console.log(`exporting ${ART_DIR} with ${mlab}`)
execFileSync('node', [mlab, 'export', ART_DIR], { stdio: 'inherit' })

const pack = JSON.parse(readFileSync(join(EXPORT_DIR, PACK_FILE), 'utf8')) as Record<string, { files?: PackFile[] }>
const urls = new Set<string>([PACK_FILE])
for (const section of Object.values(pack)) {
  for (const file of section.files ?? []) {
    for (const url of [file.url, file.textureURL, file.atlasURL, file.normalMap].flat()) {
      if (typeof url === 'string') urls.add(url)
    }
  }
}

rmSync(CLIENT_ASSETS_DIR, { recursive: true, force: true })
for (const url of urls) {
  const target = join(CLIENT_ASSETS_DIR, url)
  mkdirSync(dirname(target), { recursive: true })
  cpSync(join(EXPORT_DIR, url), target)
}
console.log(`copied ${urls.size} files to ${CLIENT_ASSETS_DIR}`)

rmSync(MAPS_TILESET_DIR, { recursive: true, force: true })
cpSync(TILED_EXPORT_DIR, MAPS_TILESET_DIR, { recursive: true })
console.log(`copied the Tiled pieces tileset to ${MAPS_TILESET_DIR}`)
