import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { CHAPEL_LAMP, findPath, loadTiledMap, npcSpawn, placeClinic, vec2, type TiledMap, type Vec2 } from '@ff2/shared'
import { describe, expect, it } from 'vitest'

const tiled = JSON.parse(readFileSync(join(process.cwd(), 'maps/vila.tmj'), 'utf8')) as TiledMap
const village = loadTiledMap(tiled)

/** Where a farmer comes from at the front of the fair square (map tiles): the gate road, the bench and the forge side. */
const SQUARE_FRONT = [vec2(33.5, 33.5), vec2(30.9, 31.7), vec2(32.3, 30.5)] as const
/** Going round the fountain took about twice the straight line; a clear way bends only a little. */
const MOST_DETOUR = 1.25

const distance = (a: Vec2, b: Vec2) => Math.hypot(b.x - a.x, b.y - a.y)

function walkLength(from: Vec2, path: readonly Vec2[]): number {
  return path.reduce((sum, point, i) => sum + distance(i ? path[i - 1]! : from, point), 0)
}

describe('Vila do Sino', () => {
  it.each(['lurdinha', 'patricia'] as const)('keeps a direct way past the fountain to %s at the stalls', (npc) => {
    const post = village.spawns.get(npcSpawn(npc, 'posto'))!
    for (const from of SQUARE_FRONT) {
      const path = findPath(village.collision, from, post)
      expect(path.length).toBeGreaterThan(0)
      expect(walkLength(from, path) / distance(from, post)).toBeLessThan(MOST_DETOUR)
    }
  })

  it("leaves the ground of Wilso's clinic free, as it is only put there when the map loads", () => {
    const withClinic = loadTiledMap(tiled)
    placeClinic(withClinic)
    const clinic = withClinic.pieces.at(-1)!.footprint
    const [us, vs] = [clinic.map(({ x }) => x), clinic.map(({ y }) => y)]
    const isUnder = ({ x, y }: Vec2) =>
      x > Math.min(...us) && x < Math.max(...us) && y > Math.min(...vs) && y < Math.max(...vs)
    expect(village.pieces.filter(({ position }) => isUnder(position)).map(({ piece }) => piece)).toEqual([])
  })

  it("keeps the ground closed where the restored chapel's lamp will stand", () => {
    const chapel = village.pieces.find(({ piece }) => piece === 'capela_ruina')!.position
    expect(village.collision.isBlockedAt(chapel.x + CHAPEL_LAMP.u, chapel.y + CHAPEL_LAMP.v)).toBe(true)
  })
})
