/**
 * Validates every map in maps/: the loader's own checks, the ground (atelier's tileset), pieces known to the atelier atlas, and doors that lead to
 * a real map and spawn. Exits 1 with every problem listed. Runs in CI.
 * usage: pnpm check:maps
 */
import { readdirSync, readFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  GroundTileset,
  loadTiledMap,
  MapFormatError,
  readGround,
  type GameMap,
  type GroundTilesetData,
  type TiledMap,
} from '@ff2/shared'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const MAPS_DIR = join(ROOT, 'maps')
const ATLAS_FILE = join(ROOT, 'apps/client/public/assets/atelier/phaser/pecas.json')
const GROUND_INFO_FILE = join(ROOT, 'apps/client/public/assets/atelier/tiles/chao.json')
const MAP_EXTENSION = '.tmj'

const atlasFrames = new Set(Object.keys((JSON.parse(readFileSync(ATLAS_FILE, 'utf8')) as { frames: object }).frames))
const groundTileset = new GroundTileset(JSON.parse(readFileSync(GROUND_INFO_FILE, 'utf8')) as GroundTilesetData)
const problems: string[] = []
const maps = new Map<string, GameMap>()

for (const file of readdirSync(MAPS_DIR).filter((name) => name.endsWith(MAP_EXTENSION))) {
  const id = basename(file, MAP_EXTENSION)
  try {
    const tiled = JSON.parse(readFileSync(join(MAPS_DIR, file), 'utf8')) as TiledMap
    maps.set(id, loadTiledMap(tiled))
    // The ground: atelier's tileset, every corner agreed on by the cells around it, a tile for every cell.
    const groundProblems: string[] = []
    const ground = readGround(tiled, groundTileset, groundProblems)
    for (let v = 0; v < ground.height; v++) {
      for (let u = 0; u < ground.width; u++) {
        if (ground.tileAt(u, v) < 0) groundProblems.push(`ground cell ${u},${v} meets three terrains`)
      }
    }
    problems.push(...groundProblems.map((problem) => `${file}: ${problem}`))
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
