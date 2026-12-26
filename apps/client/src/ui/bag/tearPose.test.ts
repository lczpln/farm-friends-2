import { expect, it } from 'vitest'
import { TEAR_CLOSE, TEAR_FOLDS, TEAR_LOOK, TEAR_OPEN } from '../../constants/seedTear'
import { foldOf, settleTear, tearFront, tearFrontAt, tearSteps, wholePaper } from './tearPose'

const msOf = (steps: readonly { ms: number }[]) => steps.reduce((sum, { ms }) => sum + ms, 0)

it('tears the whole strip from the right to its rest at the left', () => {
  const state = { ...wholePaper(), open: true }
  expect(tearFront(state)).toBe(TEAR_LOOK.from)
  expect(foldOf(state)).toBe(0)
  expect(tearSteps(state)).toEqual(TEAR_OPEN)
  settleTear(state)
  expect(tearFront(state)).toBe(TEAR_LOOK.rest)
  expect(foldOf(state)).toBe(TEAR_FOLDS.length - 1)
  expect(tearSteps(state)).toEqual([])
  expect(tearFrontAt(state, 0)).toBeLessThan(tearFrontAt(state, 90))
})

it('turns back from where it is, in the time that is left', () => {
  expect(tearSteps({ open: false, progress: 1, slant: 6 })).toEqual([TEAR_CLOSE])
  expect(tearSteps({ open: false, progress: 0.5, slant: 9 })).toEqual([{ ...TEAR_CLOSE, ms: TEAR_CLOSE.ms / 2 }])
  expect(tearSteps(wholePaper())).toEqual([])
})

it('goes on with the tear after the receipt is drawn anew, without starting over', () => {
  const steps = tearSteps({ open: true, progress: 0.7, slant: 8 })
  expect(steps.map(({ to }) => to)).toEqual([1.012, 1])
  expect(msOf(steps)).toBeLessThan(msOf(TEAR_OPEN.slice(-2)))
  // Pulled a hair too far, it only settles.
  expect(tearSteps({ open: true, progress: 1.012, slant: 8 })).toEqual(TEAR_OPEN.slice(-1))
})
