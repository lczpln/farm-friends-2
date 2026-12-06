import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

/** The repository root, so the tools work from any directory. */
export const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
/** The art project (art/) the tools write into. */
export const ART_DIR = join(REPO_ROOT, 'art')
/** Screen scenes asset-atelier draws with `mlab scene art <id>`. */
export const SCENES_DIR = join(ART_DIR, 'scenes')
/** The art JSON files are written with one space per level, as the atelier files are. */
export const JSON_INDENT = 1

/** Art pixels per drawing pixel of the art project (art/projeto.json settings.density; 1 when it says none). */
export const ART_DENSITY: number = (() => {
  const project = JSON.parse(readFileSync(join(ART_DIR, 'projeto.json'), 'utf8')) as { settings?: { density?: number } }
  return project.settings?.density ?? 1
})()
