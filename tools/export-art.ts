/**
 * Exports the art project with asset-atelier, copies the Phaser files the game loads into the client and the Tiled
 * pieces and ground tilesets into maps/ (where map makers place pieces and paint the ground).
 * usage: pnpm art:export [--mlab ../asset-atelier/mlab.mjs]
 * Pull asset-atelier's main before running it (CLAUDE.md): the engine is never vendored here.
 */
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  ATELIER_FONT,
  BIOME_SCENE,
  ENTRY_SCENE,
  ENTRY_SCENE_IDS,
  ICONS_IMAGE_FILE,
  ICONS_INFO_FILE,
  fontImageFile,
  fontInfoFile,
  sceneFile,
} from '../apps/client/src/constants/entryArt'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const ART_DIR = join(ROOT, 'art')
const EXPORT_DIR = join(ART_DIR, 'export')
const CLIENT_ASSETS_DIR = join(ROOT, 'apps/client/public/assets/atelier')
/** Atelier's Tiled tileset of the pieces (images + footprints), for placing pieces in Tiled. */
const TILED_EXPORT_DIR = join(EXPORT_DIR, 'tiled')
const MAPS_TILESET_DIR = join(ROOT, 'maps/tilesets/atelier')
/** Atelier's iso ground tileset, for painting maps in Tiled with its terrain (corner) brush. */
const GROUND_TILESET_FILES = ['chao.tsj', 'chao.tsx', 'chao.png']
const GROUND_EXPORT_DIR = join(EXPORT_DIR, 'tiles')
const PACK_FILE = 'phaser/pack.json'
/**
 * Files the game loads that atelier's Phaser pack does not list: the fonts (atlas + glyph table), the icon sheet and
 * the entry screens' scene pictures.
 */
const EXTRA_CLIENT_FILES = [
  ...Object.values(ATELIER_FONT).flatMap((font) => [fontImageFile(font), fontInfoFile(font)]),
  ICONS_IMAGE_FILE,
  ICONS_INFO_FILE,
  ...ENTRY_SCENE_IDS.map(sceneFile),
]
/** The website (apps/site) shows the art too: the panorama, the logo and the biome cards, in art pixels. */
const SITE_ART_DIR = join(ROOT, 'apps/site/public/arte')
const SITE_SCENE_IDS = ['site-panorama', ENTRY_SCENE.logo, ...Object.values(BIOME_SCENE)]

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
const urls = new Set<string>([PACK_FILE, ...EXTRA_CLIENT_FILES])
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
for (const file of GROUND_TILESET_FILES) cpSync(join(GROUND_EXPORT_DIR, file), join(MAPS_TILESET_DIR, file))
console.log(`copied the Tiled pieces and ground tilesets to ${MAPS_TILESET_DIR}`)

rmSync(SITE_ART_DIR, { recursive: true, force: true })
mkdirSync(SITE_ART_DIR, { recursive: true })
for (const sceneId of SITE_SCENE_IDS) cpSync(join(EXPORT_DIR, sceneFile(sceneId)), join(SITE_ART_DIR, `${sceneId}.png`))
console.log(`copied ${SITE_SCENE_IDS.length} pictures to ${SITE_ART_DIR}`)
