import { readFileSync } from 'node:fs'
import {
  FOREST_PEEK_SIDE,
  WILD_FRAME,
  brazilDay,
  isBigTreeFrame,
  loadTiledMap,
  vec2,
  type ForestDoc,
} from '@ff2/shared'
import { expect, it, vi } from 'vitest'
import { drawVisitorTree, visitorHides, visitorNight, visitorTree } from './forestVisitor'

const hill = loadTiledMap(JSON.parse(readFileSync(new URL('../../../../maps/morro.tmj', import.meta.url), 'utf8')))
const at = (time: string) => Date.parse('2026-12-' + time + ':00-03:00')

function forest(): ForestDoc {
  const doc: ForestDoc = { v: 2, day: 0, nextId: 0, trees: {}, planted: {} }
  for (const { id, piece, scenery } of hill.pieces) {
    if (!scenery && isBigTreeFrame(piece)) doc.trees[id] = { tree: piece, stage: piece, hits: 0, regrowAt: null }
  }
  return doc
}

it('uses its own 19:00–05:00 Brasília window, keeping the evening as the key after midnight', () => {
  const evening = brazilDay(at('28T19:00'))
  expect(visitorNight(at('28T18:59'))).toBeUndefined()
  for (const time of ['28T19:00', '28T23:59', '29T00:00', '29T04:59']) expect(visitorNight(at(time))).toBe(evening)
  expect(visitorNight(at('29T05:00'))).toBeUndefined()
})

it('chooses only standing adult trunks in clear sightlines on the actual hill', () => {
  const { trees } = forest()
  const ids = Object.keys(FOREST_PEEK_SIDE)
  for (const id of ids) expect(trees[id]).toBeDefined()
  for (const tree of Object.values(trees)) tree.stage = WILD_FRAME.stump
  trees[ids[0]!]!.stage = WILD_FRAME.smallTree
  trees[ids[1]!]!.stage = WILD_FRAME.seedSapling
  const night = brazilDay(at('28T19:00'))
  expect(drawVisitorTree(night, trees)).toBe(0)
  const only = ids[2]!
  trees[only]!.stage = trees[only]!.tree
  expect(drawVisitorTree(night, trees)).toBe(Number(only))
})

it('preserves the shared tree through reload, midnight, other growth and felling, including a quiet night', () => {
  const changed = vi.fn()
  const doc = forest()
  const dusk = at('28T19:00')
  const tree = visitorTree(doc, dusk, changed)
  expect(tree).toBeGreaterThan(0)
  expect(visitorTree(forest(), dusk, vi.fn())).toBe(tree)
  const restored = structuredClone(doc)
  for (const [key, value] of Object.entries(restored.trees)) if (Number(key) !== tree) value.stage = null
  expect(visitorTree(restored, at('29T00:01'), changed)).toBe(tree)
  restored.trees = forest().trees
  restored.trees[tree]!.stage = WILD_FRAME.stump
  expect(visitorTree(restored, at('29T04:15'), changed)).toBe(0)
  expect(visitorTree(doc, at('29T05:00'), changed)).toBe(0)
  expect(changed).toHaveBeenCalledTimes(1)
  expect(visitorTree(doc, at('29T19:00'), changed)).toBe(0)
  expect(visitorTree(structuredClone(doc), at('30T01:00'), changed)).toBe(0)
  expect(changed).toHaveBeenCalledTimes(2)
})

it('rolls close to five percent over a fixed run of nights', () => {
  const { trees } = forest()
  let visits = 0
  const nights = 20000
  for (let day = 0; day < nights; day++) if (drawVisitorTree(day, trees)) visits++
  expect(visits / nights).toBeCloseTo(0.05, 2)
})

it('hides for any farmer within three tiles and waits for everyone to clear four, even if the closest one left', () => {
  const tree = vec2(12, 10)
  const far = vec2(8, 10)
  const mid = vec2(15, 12)
  const near = vec2(12, 13)
  expect(visitorHides(tree, [far, mid], false)).toBe(false)
  expect(visitorHides(tree, [far, near, mid], false)).toBe(true)
  expect(visitorHides(tree, [far, mid], true)).toBe(true)
  expect(visitorHides(tree, [far], true)).toBe(false)
  expect(visitorHides(tree, [], true)).toBe(false)
})
