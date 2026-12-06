import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { type JsonValue, pyJson } from './pyJson'
import { JSON_INDENT, SCENES_DIR } from './paths'

/** Screen px per art px (art/projeto.json pixel). */
export const ART_PIXEL = 4

/** An atelier screen scene, as written to art/scenes/<id>.json. */
export interface Scene {
  readonly id: string
  readonly [key: string]: JsonValue
}

/** Writes a scene where `mlab scene art <id>` reads it, and returns the file's path. */
export function writeScene(scene: Scene): string {
  const path = join(SCENES_DIR, `${scene.id}.json`)
  writeFileSync(path, pyJson(scene, JSON_INDENT) + '\n')
  return path
}
