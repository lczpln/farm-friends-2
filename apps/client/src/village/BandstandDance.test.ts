import { readFileSync } from 'node:fs'
import {
  CAUSO_MEMORY,
  DANCE,
  FARM_MAP_FILES,
  FOOTPRINT_HALF_SIZE_TILES,
  MAP_SPAWN,
  causoMemories,
  danceSpot,
  danceUnlocked,
  doorAt,
  loadTiledMap,
  rehearsalSpot,
  type PlayerDoc,
  vec2,
  worldToTile,
  type TiledMap,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { describe, it, expect, vi, afterEach } from 'vitest'
import type { GameAudio } from '../audio/GameAudio'
import { BandstandDance, danceCentre, dancePrint } from './BandstandDance'

function mapOf(name: string) {
  const path = new URL('../../../../maps/' + name + '.tmj', import.meta.url)
  return loadTiledMap(JSON.parse(readFileSync(path, 'utf8')) as TiledMap)
}

afterEach(() => vi.unstubAllGlobals())

describe('the rehearsal of the gentleman without a partner', () => {
  it('waits for both the note and the conversation, including across a reload', () => {
    const ready = (...seen: string[]) => danceUnlocked({ story: { seen } } as PlayerDoc)
    expect(ready()).toBe(false)
    expect(ready(DANCE.note)).toBe(false)
    expect(ready(DANCE.heard)).toBe(false)
    expect(ready(DANCE.note, DANCE.heard)).toBe(true)
  })
  it('keeps only the album memory on later visits, without closing another player’s dance', () => {
    const seen = [DANCE.note, DANCE.heard]
    const first = { story: { seen: [...seen, CAUSO_MEMORY.lobo] } } as PlayerDoc
    const other = { story: { seen } } as PlayerDoc
    expect(danceUnlocked(first)).toBe(false)
    expect(causoMemories(first)).toEqual(['lobo'])
    expect(danceUnlocked(other)).toBe(true)
  })
  it.each([false, true])(
    'retries an interruption but retires every print after the bow, reduced motion %s',
    (still) => {
      vi.stubGlobal('window', { matchMedia: () => ({ matches: still }) })
      const icons = ['andar', 'laco-xadrez', 'pegada-botina', 'pegada-lobo'].map((id, index) => ({ id, index }))
      const created: string[] = []
      const active = new Set<number>()
      const scene = {
        cache: { json: { get: () => ({ icons }) } },
        add: {
          image: (x: number, y: number, _key: string, index: number) => {
            const serial = created.push(icons[index]!.id)
            active.add(serial)
            const chain = vi.fn().mockReturnThis()
            return {
              x,
              y,
              setVisible: chain,
              setDisplaySize: chain,
              setDepth: chain,
              setPosition: chain,
              setAngle: chain,
              setAlpha: chain,
              destroy: () => active.delete(serial),
            }
          },
        },
      } as unknown as Phaser.Scene
      const spot = { x: 0, y: 0 }
      const onBow = vi.fn()
      const dance = new BandstandDance(scene, spot, { load: vi.fn(), play: vi.fn() } as unknown as GameAudio, onBow)
      dance.update(spot, false, 200)
      expect(created).not.toContain('laco-xadrez')
      dance.update(spot, true, 100)
      dance.update({ x: 3, y: 0 }, true, 10)
      expect(onBow).not.toHaveBeenCalled()
      expect(active.size).toBe(1)
      for (let i = 0; i < 62; i++) dance.update(spot, true, 100)
      expect(onBow).not.toHaveBeenCalled()
      for (let i = 62; i < 140; i++) dance.update(spot, true, 100)
      expect(onBow).toHaveBeenCalledOnce()
      expect(created.filter((id) => id === 'pegada-lobo')).toHaveLength(4)
      expect(active.size).toBe(0)
      const rendered = created.length
      dance.update({ x: 3, y: 0 }, true, 10)
      for (let i = 0; i < 140; i++) dance.update(spot, true, 100)
      expect(created).toHaveLength(rendered)
      expect(onBow).toHaveBeenCalledOnce()
    },
  )
  it.each(FARM_MAP_FILES)('leaves a walkable note away from the entrance and the exit of %s', (file) => {
    const map = mapOf(file)
    const entry = map.spawns.get(MAP_SPAWN.farmFromVillage)!
    const spot = rehearsalSpot(entry)
    expect(Math.abs(spot.x - entry.x)).toBeGreaterThan(1)
    expect(doorAt(map, spot)).toBeFalsy()
    expect(map.collision.isSquareBlocked(spot.x, spot.y, FOOTPRINT_HALF_SIZE_TILES)).toBe(false)
  })
  it('keeps the invitation on the left of the stage before and after restoration', () => {
    const map = mapOf('vila')
    const spot = danceSpot(map)!
    const stage = map.pieces.find((p) => p.piece === 'coreto_ruina')!
    expect(spot.x - spot.y).toBeLessThan(stage.position.x - stage.position.y)
    expect(map.collision.isSquareBlocked(spot.x, spot.y, FOOTPRINT_HALF_SIZE_TILES)).toBe(false)
    expect(danceSpot({ ...map, pieces: [{ ...stage, piece: 'coreto_restaurado' }] })).toEqual(spot)
    expect(danceSpot({ ...map, pieces: [] })).toBeUndefined()
  })
  it('dances on open ground, with no house or prop over the prints', () => {
    const map = mapOf('vila')
    const centre = danceCentre(danceSpot(map)!)
    for (let beat = 0; beat <= 16; beat++) {
      for (const [partner, foot] of [
        [0, 0],
        [0, 1],
        [1, 0],
        [1, 1],
      ] as const) {
        const print = dancePrint(beat, partner, foot)
        const { x, y } = worldToTile(centre.x + print.x, centre.y + print.y, vec2())
        // What stands a little down the screen from a print is drawn over it.
        for (let ahead = 0; ahead <= 1.5; ahead += 0.25)
          expect(map.collision.isBlockedAt(x + ahead, y + ahead)).toBe(false)
      }
    }
  })
  it('keeps partners apart, with four different paw prints replacing only the second pair', () => {
    for (let beat = 0; beat < 16; beat++) {
      const pair = dancePrint(beat, 0, 0)
      const other = dancePrint(beat, 1, 0)
      expect(other.paws).toBe(false)
      expect(Math.hypot(pair.x - other.x, pair.y - other.y)).toBeGreaterThan(30)
    }
    expect(dancePrint(16, 0, 0).paws).toBe(false)
    const paws = [0, 1, 2, 3].map((foot) => dancePrint(16, 1, foot))
    expect(paws.every((p) => p.paws)).toBe(true)
    expect(new Set(paws.map((p) => p.x + ',' + p.y)).size).toBe(4)
  })
})
