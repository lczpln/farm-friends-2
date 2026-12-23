import { describe, expect, it } from 'vitest'
import { PICK_CARDS, PICK_GRID } from '../../constants/characterPicker'
import { clampScroll, pickLayout, scrollTo, showsCards, visiblePart } from './pickLayout'

const ROW = PICK_GRID.height + PICK_GRID.gap

describe('pickLayout', () => {
  it('shows a few items as cards in one row and more as a grid', () => {
    expect(pickLayout(PICK_CARDS.most).height).toBe(PICK_CARDS.height)
    const grid = pickLayout(PICK_CARDS.most + 1)
    expect(grid.cells[0]!.width).toBe(PICK_GRID.width)
    expect(showsCards(2, false)).toBe(false)
  })

  it('starts a new row after the last column and keeps the last short row', () => {
    const { cells, height } = pickLayout(PICK_GRID.columns * 2 + 1)
    expect(cells[PICK_GRID.columns]).toMatchObject({ x: 0, y: ROW })
    expect(height).toBe(ROW * 3 - PICK_GRID.gap)
  })
})

describe('scrolling', () => {
  it('cuts the cells at the window and drops the ones out of it', () => {
    const cell = { y: ROW, height: PICK_GRID.height }
    expect(visiblePart(cell, 0, ROW)).toBeNull()
    expect(visiblePart(cell, 0, ROW + 10)).toEqual({ top: 0, height: 10 })
    expect(visiblePart(cell, ROW + 6, ROW)).toEqual({ top: 6, height: PICK_GRID.height - 6 })
  })

  it('stays within the content and does not move what already fits', () => {
    expect(clampScroll(-20, 300, 100)).toBe(0)
    expect(clampScroll(900, 300, 100)).toBe(200)
    expect(clampScroll(50, 80, 100)).toBe(0)
  })

  it('brings a cell into the window by the shortest way', () => {
    expect(scrollTo({ y: 0, height: 50 }, 60, 100)).toBe(0)
    expect(scrollTo({ y: 180, height: 50 }, 0, 100)).toBe(130)
    expect(scrollTo({ y: 70, height: 20 }, 40, 100)).toBe(40)
  })
})
