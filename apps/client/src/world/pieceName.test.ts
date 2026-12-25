import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { FARM_MAP_FILE, loadTiledMap, WILD_FRAME, type MapPiece, type TiledMap } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { PIECE_LOOPS } from '../constants/motion'
import { TREE_LOOKS, looksOf, type VariedTree } from '../constants/treeLooks'
import { farmPieceArtFrame, pieceArtFrame, treeLook } from './pieceName'

const here = dirname(fileURLToPath(import.meta.url))
const readJson = (path: string): unknown => JSON.parse(readFileSync(join(here, path), 'utf8'))
const { frames } = readJson('../../public/assets/atelier/phaser/pecas.json') as { frames: Record<string, unknown> }
const TREES = Object.keys(TREE_LOOKS) as VariedTree[]
/** Small trees have no wind sway yet, whatever their crown. */
const STILL_TREES: readonly string[] = [WILD_FRAME.smallTree]

function piecesOf(file: string): readonly MapPiece[] {
  return loadTiledMap(readJson(`../../../../maps/${file}.tmj`) as TiledMap).pieces
}

describe('the drawings a tree comes in', () => {
  it.each(TREES)('%s: each is in the atlas with its shadow, and its neighbours never sway alone', (tree) => {
    for (const look of looksOf(tree)) {
      expect(frames[look], look).toBeDefined()
      expect(frames[`${look}_sombra`], look).toBeDefined()
      if (!STILL_TREES.includes(tree)) expect(frames[`${PIECE_LOOPS[look]} 0`], look).toBeDefined()
    }
  })

  it('gives trees planted one after another different crowns, each kept by its id', () => {
    const looks = TREE_LOOKS[WILD_FRAME.smallTree]
    const planted = looks.map((_, i) => treeLook(WILD_FRAME.smallTree, 1_000_003 + i))
    expect(new Set(planted)).toEqual(new Set(looks))
  })

  it('leaves everything else with its own drawing', () => {
    for (const frame of [WILD_FRAME.seedSapling, WILD_FRAME.weeds, 'casa-pedra']) expect(treeLook(frame, 7)).toBe(frame)
  })
})

describe('fixed scenery never reads as a tree to chop', () => {
  it.each([
    [FARM_MAP_FILE.forest, 'arvore', 'arvore_cipos'],
    [FARM_MAP_FILE.mountain, 'pinheiro', 'pinheiro_araucaria'],
  ] as const)('%s farm: its %s scenery wears %s drawings, and the choppable ones never do', (file, piece, scenery) => {
    const trees = piecesOf(file).filter((p) => p.piece.startsWith(piece))
    const fixed = trees.filter((p) => p.scenery)
    expect(fixed.length).toBeGreaterThan(0)
    for (const tree of trees) expect(looksOf(scenery).includes(farmPieceArtFrame(tree))).toBe(!!tree.scenery)
  })

  it('keeps the pines of the Morro pines (#641)', () => {
    const pines = piecesOf('morro').filter((p) => p.scenery && p.piece === 'pinheiro')
    expect(pines.length).toBeGreaterThan(0)
    for (const pine of pines) expect(looksOf('pinheiro')).toContain(pieceArtFrame(pine))
  })
})
