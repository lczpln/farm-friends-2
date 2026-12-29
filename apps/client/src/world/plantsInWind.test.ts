import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { FARM_MAP_FILES, loadTiledMap, MAP_ID, ORCHARD, WILD_SHEETS, type TiledMap } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { PIECE_LOOPS, WIND_BENDS } from '../constants/motion'
import { TREE_LOOKS } from '../constants/treeLooks'

interface AtlasFrame {
  spriteSourceSize: { y: number; h: number }
  sourceSize: { h: number }
  pivot: { y: number }
}

const here = dirname(fileURLToPath(import.meta.url))
const readJson = (path: string): unknown => JSON.parse(readFileSync(join(here, path), 'utf8'))
const { frames } = readJson('../../public/assets/atelier/phaser/pecas.json') as { frames: Record<string, AtlasFrame> }

/** How the frame of anything green begins, on the maps and among what grows. */
const PLANT = /^(arbusto|arvore|canteiro|florzinhas|jabuticabeira|laranjeira|mangueira|mato|parreira|pinheiro|tufo)/
/** Lying trunks: nothing left to sway. */
const LYING = /-caida_/

const OUTDOORS = [...FARM_MAP_FILES, MAP_ID.village, MAP_ID.morro, MAP_ID.river]

function plantsOf(file: string): string[] {
  return loadTiledMap(readJson(`../../../../maps/${file}.tmj`) as TiledMap).pieces.map(({ piece }) => piece)
}

describe('plants in the wind', () => {
  it('moves every plant of the maps, every stage of what grows and every drawing of a tree', () => {
    // A tree with ripe fruit has no sheet: it goes by the tree's own name.
    const ripe = ORCHARD.map(({ tree }) => tree)
    const shown = [...OUTDOORS.flatMap(plantsOf), ...WILD_SHEETS.keys(), ...ripe, ...Object.values(TREE_LOOKS).flat()]
    // The vine has no flower stage of its own, so nothing is drawn by that name.
    const plants = shown.filter((frame) => frames[frame] && PLANT.test(frame) && !LYING.test(frame))
    const still = plants.filter((frame) => !PIECE_LOOPS[frame] && !WIND_BENDS[frame])
    expect([...new Set(still)]).toEqual([])
  })

  it.each(Object.entries(WIND_BENDS))('%s has something above its still part to bend', (frame, { stillTo }) => {
    const art = frames[frame]!
    const top = art.pivot.y * art.sourceSize.h - art.spriteSourceSize.y
    expect(top).toBeGreaterThan(stillTo)
  })
})
