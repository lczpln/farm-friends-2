/**
 * Exports the art project with asset-atelier, copies the Phaser files the game loads into the client and the Tiled
 * pieces and ground tilesets into maps/ (where map makers place pieces and paint the ground).
 * usage: pnpm art:export [--mlab ../asset-atelier/mlab.mjs] [--no-cache-restore] [--publish-cache]
 * The export cache lives on the orphan branch `art-cache` (tools/lib/artCache.ts): restored before the export, and
 * with --publish-cache pushed back after it as the union of the restored cache and this run (never pruned; refused if it would shrink
 * sharply). Do it only after an export of the art on main.
 * Pull asset-atelier's main before running it (CLAUDE.md): the engine is never vendored here.
 */
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ART_CACHE_BRANCH, StaleArtCacheError, publishArtCache, restoreArtCache } from './lib/artCache'
import { RgbaImage } from './lib/image'
import { packCharacterPalettes } from './pack-character-palettes'
import { packCharacterSheets } from './pack-character-sheets'
import { packGroundTileset } from './pack-ground-tileset'
import { packLitPieces } from './pack-lit-pieces'
import {
  ATELIER_FONT,
  BIOME_SCENE,
  ENTRY_SCENE,
  FONTS_DIR,
  SCREEN_SCENE_IDS,
  ICONS_IMAGE_FILE,
  ICONS_INFO_FILE,
  LIVE_BACKDROP_SCENES,
  PIECES_FILE_PREFIX,
  liveSceneInfoFile,
  type LiveSceneInfo,
  fontImageFile,
  fontInfoFile,
  sceneFile,
} from '../apps/client/src/constants/entryArt'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const ART_DIR = join(ROOT, 'art')
const ART_CACHE_DIR = join(ART_DIR, '.cache')
/** Exports overtaken by another agent's publish are redone this many times before giving up. */
const MAX_CACHE_ATTEMPTS = 3
const EXPORT_DIR = join(ART_DIR, 'export')
const CLIENT_ASSETS_DIR = join(ROOT, 'apps/client/public/assets/atelier')
/** Atelier's Tiled tileset of the pieces (images + footprints), for placing pieces in Tiled. */
const TILED_EXPORT_DIR = join(EXPORT_DIR, 'tiled')
const MAPS_TILESET_DIR = join(ROOT, 'maps/tilesets/atelier')
/** Atelier's iso ground tileset, for painting maps in Tiled with its terrain (corner) brush. */
const GROUND_TILESET_FILES = ['chao.tsj', 'chao.tsx', 'chao.png']
const GROUND_EXPORT_DIR = join(EXPORT_DIR, 'tiles')
const PACK_FILE = 'phaser/pack.json'
/** Files the game loads that atelier's Phaser pack does not list: the fonts (atlas + glyph table) and the icon sheet. */
const EXTRA_CLIENT_FILES = [
  ...Object.values(ATELIER_FONT).flatMap((font) => [fontImageFile(font), fontInfoFile(font)]),
  ICONS_IMAGE_FILE,
  ICONS_INFO_FILE,
]
const MANIFEST_FILE = 'manifest.json'
/**
 * The website (apps/site) shows the art too, in art pixels: the panorama, the logo, the play button, the section
 * headings, the biome cards and the game's icon sheet.
 */
const SITE_ART_DIR = join(ROOT, 'apps/site/public/arte')
const SITE_SCENE_IDS = [
  'site-panorama',
  'pwa-amanhecer-site',
  'site-botao-jogar',
  'site-faixa-historia',
  'site-faixa-biomas',
  'site-faixa-como',
  ENTRY_SCENE.logo,
  'ui-cartao',
  ...Object.values(BIOME_SCENE),
]
/** The icon sheet keeps its export name, and its json tells the site where each icon sits. */
const SITE_ICON_FILES = [ICONS_IMAGE_FILE, ICONS_INFO_FILE]
/**
 * Files the title screen reuses from the game's own copy (made earlier in this run, character sheets already packed),
 * as paths under the client assets folder: the game's title scene and its layers, the paper, chip, medal and plank, the hen and three
 * bitmap fonts. They land flat in the site's art folder (fonts under `fontes/`).
 */
const SITE_CLIENT_FILES = [
  'cenas/titulo-sitio.png',
  'cenas/titulo-sitio_fundo_0_ceu.png',
  'cenas/titulo-sitio_fundo_1_morros-longe.png',
  'cenas/titulo-sitio_fundo_2_morros.png',
  'cenas/hud-aviso-papel.png',
  'cenas/hud-chip-largo.png',
  'cenas/hud-medalha.png',
  'personagens/galinha.png',
  'personagens/galinha.json',
  ...[ATELIER_FONT.hud, ATELIER_FONT.label, ATELIER_FONT.button].flatMap((font) => [
    fontImageFile(font),
    fontInfoFile(font),
  ]),
]

interface ManifestScene {
  scene: string
  /** The picture, in art pixels. Atelier writes one file for scenes that look alike, so it may be another's name. */
  file: string
}

/** One file to copy: from the export, to where the game or the site loads it. */
interface CopyJob {
  from: string
  to: string
}

/** Each scene's picture as the manifest names it, copied under the scene's own name (`cenas/<id>.png`). */
function scenePictureJobs(
  manifest: { scenes: ManifestScene[] },
  sceneIds: readonly string[],
  toDir: string,
  name: (id: string) => string,
): CopyJob[] {
  return sceneIds.map((id) => {
    const entry = manifest.scenes.find((scene) => scene.scene === id)
    if (!entry) throw new Error(`the export has no scene ${id}`)
    return { from: join(EXPORT_DIR, entry.file), to: join(toDir, name(id)) }
  })
}

/**
 * A live backdrop's info and the files it names outside the pieces atlas. The info gets each placement's `flip` from
 * the scene file (atelier draws a flipped piece as its own picture; the game flips the atlas frame instead).
 */
function liveBackdropJobs(sceneId: string): { jobs: CopyJob[]; info: LiveSceneInfo } {
  const info = JSON.parse(readFileSync(join(EXPORT_DIR, liveSceneInfoFile(sceneId)), 'utf8')) as LiveSceneInfo & {
    placements: (LiveSceneInfo['placements'][number] & { item: number })[]
  }
  const scene = JSON.parse(readFileSync(join(ART_DIR, 'scenes', `${sceneId}.json`), 'utf8')) as {
    items: { flip?: 'x' }[]
  }
  for (const placement of info.placements) {
    const flip = scene.items[placement.item]?.flip
    if (flip) placement.flip = flip
  }
  const files = new Set<string>(info.backgroundLayers.map((layer) => layer.file))
  for (const sprite of info.sprites) {
    if (!sprite.file.startsWith(PIECES_FILE_PREFIX)) files.add(sprite.file)
    if (sprite.shadow) files.add(sprite.shadow)
  }
  const jobs = [...files].map((file) => ({ from: join(EXPORT_DIR, file), to: join(CLIENT_ASSETS_DIR, file) }))
  return { jobs, info }
}

/** Checks every source first, so a missing file leaves the old copies in place instead of half a folder. */
function copyInto(dir: string, jobs: readonly CopyJob[]): void {
  const missing = jobs.filter((job) => !existsSync(job.from)).map((job) => job.from)
  if (missing.length > 0) throw new Error(`missing in the export:\n${missing.join('\n')}`)
  rmSync(dir, { recursive: true, force: true })
  for (const job of jobs) {
    mkdirSync(dirname(job.to), { recursive: true })
    cpSync(job.from, job.to)
  }
  console.log(`copied ${jobs.length} files to ${dir}`)
}

interface PackFile {
  url?: string | string[]
  textureURL?: string
  atlasURL?: string
  normalMap?: string
}

const mlabFlag = process.argv.indexOf('--mlab')
const mlab = resolve(mlabFlag >= 0 ? process.argv[mlabFlag + 1]! : join(ROOT, '../asset-atelier/mlab.mjs'))

/** Restores the cache, exports, and publishes it; if another agent published meanwhile, starts over from theirs. */
function exportWithCache(): void {
  const restore = !process.argv.includes('--no-cache-restore')
  const publish = process.argv.includes('--publish-cache')
  for (let attempt = 1; attempt <= MAX_CACHE_ATTEMPTS; attempt++) {
    const restoredHead = restore ? restoreArtCache(ROOT, ART_CACHE_DIR) : null
    if (restore)
      console.log(
        restoredHead
          ? `restored the export cache from ${ART_CACHE_BRANCH}`
          : `no ${ART_CACHE_BRANCH} branch yet: full export`,
      )
    console.log(`exporting ${ART_DIR} with ${mlab}`)
    execFileSync('node', [mlab, 'export', ART_DIR], { stdio: 'inherit' })
    if (!publish) return
    try {
      console.log(
        `published the export cache as ${publishArtCache(ROOT, ART_CACHE_DIR, restoredHead)} on ${ART_CACHE_BRANCH}`,
      )
      return
    } catch (error) {
      if (!(error instanceof StaleArtCacheError)) throw error
      console.log(`${ART_CACHE_BRANCH} changed while exporting: restoring it and exporting again`)
    }
  }
  throw new Error(`${ART_CACHE_BRANCH} kept changing: ${MAX_CACHE_ATTEMPTS} exports in a row were overtaken`)
}

exportWithCache()

const pack = JSON.parse(readFileSync(join(EXPORT_DIR, PACK_FILE), 'utf8')) as Record<string, { files?: PackFile[] }>
const urls = new Set<string>(EXTRA_CLIENT_FILES)
for (const section of Object.values(pack)) {
  // Painted title poses are already baked into screen scenes, never loaded as characters.
  if (section.files) section.files = section.files.filter((file) => !file.textureURL?.startsWith('personagens/pwa-'))
  for (const file of section.files ?? []) {
    for (const url of [file.url, file.textureURL, file.atlasURL, file.normalMap].flat()) {
      if (typeof url === 'string') urls.add(url)
    }
  }
}

const manifest = JSON.parse(readFileSync(join(EXPORT_DIR, MANIFEST_FILE), 'utf8')) as { scenes: ManifestScene[] }
// Both crops are Atelier scenes. The maskable crop leaves extra foliage around the faces.
const pwaDir = join(ROOT, 'apps/client/public/pwa')
mkdirSync(pwaDir, { recursive: true })
for (const { from, to } of scenePictureJobs(manifest, ['pwa-retrato', 'pwa-icone'], pwaDir, (id) => id)) {
  const icon = RgbaImage.read(from)
  const maskable = basename(to) === 'pwa-icone'
  for (const size of maskable ? [512] : [180, 192, 512]) {
    icon.resized(size, size).write(join(pwaDir, `hen-${size}${maskable ? '-maskable' : ''}.png`), { opaque: true })
  }
}
const liveBackdrops = LIVE_BACKDROP_SCENES.map((sceneId) => ({ sceneId, ...liveBackdropJobs(sceneId) }))
copyInto(CLIENT_ASSETS_DIR, [
  ...[...urls].map((url) => ({ from: join(EXPORT_DIR, url), to: join(CLIENT_ASSETS_DIR, url) })),
  ...scenePictureJobs(manifest, SCREEN_SCENE_IDS, CLIENT_ASSETS_DIR, sceneFile),
  ...liveBackdrops.flatMap((backdrop) => backdrop.jobs),
])
writeFileSync(join(CLIENT_ASSETS_DIR, PACK_FILE), JSON.stringify(pack, null, 1))
for (const { sceneId, info } of liveBackdrops) {
  writeFileSync(join(CLIENT_ASSETS_DIR, liveSceneInfoFile(sceneId)), `${JSON.stringify(info)}\n`)
}

rmSync(MAPS_TILESET_DIR, { recursive: true, force: true })
cpSync(TILED_EXPORT_DIR, MAPS_TILESET_DIR, { recursive: true })
for (const file of GROUND_TILESET_FILES) cpSync(join(GROUND_EXPORT_DIR, file), join(MAPS_TILESET_DIR, file))
const packed = packGroundTileset({
  clientTilesDir: join(CLIENT_ASSETS_DIR, 'tiles'),
  mapsTilesetDir: MAPS_TILESET_DIR,
})
console.log(
  `copied the Tiled pieces and ground tilesets to ${MAPS_TILESET_DIR} (packed chao.png ${packed.before.width}x${packed.before.height} -> ${packed.after.width}x${packed.after.height})`,
)
packLitPieces(CLIENT_ASSETS_DIR)
const packedChars = packCharacterSheets(CLIENT_ASSETS_DIR)
console.log(
  `packed ${packedChars.pngs} character PNGs across ${packedChars.atlases} atlases (${packedChars.totalBeforeMb.toFixed(1)} MB -> ${packedChars.totalAfterMb.toFixed(1)} MB decoded, largest ${packedChars.largestSheet} at ${packedChars.maxAfterMb.toFixed(2)} MB)`,
)
const indexedChars = packCharacterPalettes(CLIENT_ASSETS_DIR)
console.log(`indexed ${indexedChars.sheets} character sheets into ${indexedChars.pictures} pictures`)

copyInto(SITE_ART_DIR, [
  ...scenePictureJobs(manifest, SITE_SCENE_IDS, SITE_ART_DIR, (id) => `${id}.png`),
  ...SITE_ICON_FILES.map((file) => ({ from: join(EXPORT_DIR, file), to: join(SITE_ART_DIR, basename(file)) })),
  ...SITE_CLIENT_FILES.map((file) => ({
    from: join(CLIENT_ASSETS_DIR, file),
    to: join(SITE_ART_DIR, file.startsWith(FONTS_DIR) ? file : basename(file)),
  })),
])
