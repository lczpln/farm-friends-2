import { defaultStarterLook } from '@ff2/shared'
import { expect, it } from 'vitest'
import { SKETCH } from '../../constants/rainSketch'
import { fitsDrawing, openingSketch, SKETCH_NEXT, SKETCH_TARGET } from './sketchSteps'

it('counts a real planting by the reader, whether on the list or pinned below it', () => {
  const row = { name: 'Ipe', farm: 'Morro', look: defaultStarterLook('mulher'), place: 1, count: 2, own: true }
  expect(openingSketch(false, { rows: [{ ...row, own: false }], pinned: null })).toBe('seed')
  expect(openingSketch(false, { rows: [row], pinned: null })).toBe('can')
  expect(openingSketch(false, { rows: [], pinned: row })).toBe('can')
  expect(openingSketch(true, { rows: [], pinned: null })).toBe('bloom')
})

it('teaches with a tap or a drag, and ignores a misplaced release or an unrelated press', () => {
  for (const page of ['seed', 'can', 'drop'] as const) {
    expect(fitsDrawing(page, SKETCH.item, SKETCH_TARGET[page])).toBe(true)
    expect(fitsDrawing(page, SKETCH.item, SKETCH.item)).toBe(true)
    expect(fitsDrawing(page, SKETCH.item, SKETCH.mark)).toBe(false)
    expect(fitsDrawing(page, SKETCH.mark, SKETCH_TARGET[page])).toBe(false)
  }
  expect(SKETCH_NEXT[SKETCH_NEXT[SKETCH_NEXT.seed]]).toBe('bloom')
  expect(fitsDrawing('bloom', SKETCH.item, SKETCH.item)).toBe(false)
  expect(fitsDrawing('bloom', SKETCH.replay, SKETCH.replay)).toBe(true)
})
