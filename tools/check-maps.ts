/**
 * Validates every map in maps/: the loader's own checks, pieces known to the atelier atlas, and doors that lead to
 * a real map and spawn. Exits 1 with every problem listed. Runs in CI.
 * usage: pnpm check:maps
 */
import { readdirSync, readFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadTiledMap, MapFormatError, type GameMap, type TiledMap } from '@ff2/shared'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const MAPS_DIR = join(ROOT, 'maps')
const ATLAS_FILE = join(ROOT, 'apps/client/public/assets/atelier/phaser/pecas.json')
const MAP_EXTENSION = '.tmj'

const atlasFrames = new Set(Object.keys((JSON.parse(readFileSync(ATLAS_FILE, 'utf8')) as { frames: object }).frames))
const problems: string[] = []
const maps = new Map<string, GameMap>()

for (const file of readdirSync(MAPS_DIR).filter((name) => name.endsWith(MAP_EXTENSION))) {
  const id = basename(file, MAP_EXTENSION)
  try {
    maps.set(id, loadTiledMap(JSON.parse(readFileSync(join(MAPS_DIR, file), 'utf8')) as TiledMap))
  } catch (error) {
    const found = error instanceof MapFormatError ? error.problems : [String(error)]
    problems.push(...found.map((problem) => `${file}: ${problem}`))
  }
}

for (const [id, map] of maps) {
  for (const piece of map.pieces) {
    if (!atlasFrames.has(piece.piece)) problems.push(`${id}: piece "${piece.piece}" is not in the atelier atlas`)
  }
  for (const door of map.doors) {
    const target = maps.get(door.targetMap)
    if (!target) problems.push(`${id}: door "${door.name}" leads to unknown map "${door.targetMap}"`)
    else if (!target.spawns.has(door.targetSpawn)) {
      problems.push(`${id}: door "${door.name}" leads to unknown spawn "${door.targetSpawn}" in "${door.targetMap}"`)
    }
  }
}

if (problems.length > 0) {
  console.error(`map check failed:\n- ${problems.join('\n- ')}`)
  process.exit(1)
}
console.log(`map check ok: ${maps.size} map(s)`)
