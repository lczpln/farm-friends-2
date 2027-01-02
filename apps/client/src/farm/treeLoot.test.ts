import { vec2, WILD_REACH_TILES } from '@ff2/shared'
import { expect, it } from 'vitest'
import { ACTION } from '../constants/interaction'
import type { Interactable } from '../interaction/Interactable'
import { treeLoot, type TreeLootParts } from './treeLoot'

const TREE_ID = 7

function partsWith(frame: string) {
  const shown = { frame }
  const piece = { id: TREE_ID, piece: frame, position: vec2(5.5, 5.5), footprint: [] }
  const target = { actions: [ACTION.walk, ACTION.cut], pieceId: TREE_ID } as unknown as Interactable
  const parts = {
    wilds: { stageNow: () => shown.frame, pieceOnScreen: () => piece },
    interactions: { onPiece: () => target, imageOf: () => undefined },
  } as unknown as TreeLootParts
  return { parts, shown }
}

it('offers a visitor the fruit of a ripe tree only, never its felling, until the fruit is gone', () => {
  const { parts, shown } = partsWith('laranjeira')
  const loot = treeLoot(parts, TREE_ID)!
  expect(loot.request).toEqual({ tree: TREE_ID })
  expect(loot.place.reach).toBe(WILD_REACH_TILES)
  expect(loot.tapped()?.actions).toEqual([ACTION.walk, ACTION.steal])
  expect(loot.isReady()).toBe(true)
  shown.frame = 'laranjeira_adulta'
  expect(loot.isReady()).toBe(false)
  for (const frame of ['laranjeira_flor', 'laranjeira_muda', 'arvore'])
    expect(treeLoot(partsWith(frame).parts, TREE_ID)).toBeUndefined()
  expect(treeLoot(parts, undefined)).toBeUndefined()
})
