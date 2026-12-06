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

interface ProjectSettings {
  screenHeight: number
  interface: [number, number]
  density?: number
}
const PROJECT_SETTINGS = (
  JSON.parse(readFileSync(join(ART_DIR, 'projeto.json'), 'utf8')) as { settings: ProjectSettings }
).settings

/** Art pixels per drawing pixel of the art project (art/projeto.json settings.density; 1 when it says none). */
export const ART_DENSITY: number = PROJECT_SETTINGS.density ?? 1
/** Screen px per art px, as atelier works it out (screenHeight over the interface height, at least 1). */
export const ART_PIXEL: number = Math.max(1, Math.round(PROJECT_SETTINGS.screenHeight / PROJECT_SETTINGS.interface[1]))
