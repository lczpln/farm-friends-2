import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { versionedUrl } from '../src/scenes/versionedUrl'
import type { Plugin } from 'vite'
import { ASSET_VERSIONS_MODULE_ID } from '../src/constants/assetVersions'

/** Hex characters of a file's SHA-256 kept as its version: enough to tell two exports of one file apart. */
const VERSION_LENGTH = 12
/** Vite's prefix for a module that exists only in a plugin. */
const RESOLVED_ID = `\0${ASSET_VERSIONS_MODULE_ID}`

/** A folder of files the game loads, and the url they are served under (relative to the game's base). */
export interface ServedDir {
  dir: string
  urlPrefix: string
}

/** The version of one file: a short hash of its bytes, so it changes exactly when the file does. */
export function contentVersion(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex').slice(0, VERSION_LENGTH)
}

/** Every file under the served folders, by the url the game asks for it (`assets/atelier/phaser/pecas.png`). */
export function collectAssetVersions(dirs: readonly ServedDir[]): Record<string, string> {
  const versions: Record<string, string> = {}
  for (const { dir, urlPrefix } of dirs) {
    for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
      if (!entry.isFile()) continue
      const path = join(entry.parentPath, entry.name)
      const url = urlPrefix + relative(dir, path).split(sep).join('/')
      versions[url] = contentVersion(readFileSync(path))
    }
  }
  return versions
}

/**
 * Exported art keeps fixed names (`phaser/pecas.png`) while its contents change with every export, so a cache that
 * keeps an old picture beside a new atlas json draws the wrong frames. This plugin hands the client the content hash
 * of every file it loads (`virtual:asset-versions`); the client puts it in the url (`?v=<hash>`, see
 * src/scenes/AssetVersionPlugin), so a new file is a new url to every cache on the way. Hashed at build time, and in
 * dev again after any served file changes.
 */
export function assetVersions(dirs: readonly ServedDir[], versions?: Record<string, string>): Plugin {
  return {
    name: 'ff2-asset-versions',
    resolveId: (id) => (id === ASSET_VERSIONS_MODULE_ID ? RESOLVED_ID : undefined),
    load(id) {
      if (id !== RESOLVED_ID) return undefined
      versions ??= collectAssetVersions(dirs)
      const serialized = JSON.stringify(versions)
      const revision = contentVersion(Buffer.from(serialized))
      return `export const revision = "${revision}"; export default ${serialized}`
    },
    generateBundle() {
      const revision = contentVersion(Buffer.from(JSON.stringify(versions ?? {})))
      this.emitFile({ type: 'asset', fileName: 'asset-revision.txt', source: revision })
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        const manifest = (versions ??= collectAssetVersions(dirs))
        // Resolve before Vite checks public files and applies the deployment base.
        return html.replace(/assets\/atelier\/cenas\/pwa-[\w-]+\.png/g, (path) => versionedUrl(path, manifest))
      },
    },
    configureServer(server) {
      const forget = (path: string) => {
        if (!dirs.some(({ dir }) => path.startsWith(dir))) return
        versions = undefined
        const module = server.moduleGraph.getModuleById(RESOLVED_ID)
        if (module) server.moduleGraph.invalidateModule(module)
      }
      server.watcher.add(dirs.map(({ dir }) => dir))
      for (const event of ['add', 'change', 'unlink'] as const) server.watcher.on(event, forget)
    },
  }
}
