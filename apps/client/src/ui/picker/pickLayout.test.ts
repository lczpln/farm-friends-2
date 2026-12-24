import { describe, expect, it } from 'vitest'
import { PICK_CARDS, PICK_GRID } from '../../constants/characterPicker'
import { clampScroll, pickLayout, scrollTo, showsCards, visiblePart, withInset } from './pickLayout'

const ROW = PICK_GRID.height + PICK_GRID.gap

describe('pickLayout', () => {
  it('shows a few items as cards in one row and more as a grid', () => {
    expect(pickLayout(PICK_CARDS.most).height).toBe(PICK_CARDS.height)
    const grid = pickLayout(PICK_CARDS.most + 1)
    expect(grid.cells[0]!.width).toBe(PICK_GRID.width)
    expect(showsCards(2, false)).toBe(false)
  })

  it('starts a short row where a full one starts, cards and grid alike', () => {
    for (const cards of [true, false]) {
      const [few, full] = [pickLayout(2, cards), pickLayout(cards ? PICK_CARDS.most : PICK_GRID.columns, cards)]
      expect(few.width).toBe(full.width)
      expect(few.cells[0]!.x).toBe(0)
    }
    expect(pickLayout(1).width).toBe(pickLayout(1, false).width)
  })

  it('starts a new row after the last column and keeps the last short row', () => {
    const { cells, height } = pickLayout(PICK_GRID.columns * 2 + 1)
    expect(cells[PICK_GRID.columns]).toMatchObject({ x: 0, y: ROW })
    expect(height).toBe(ROW * 3 - PICK_GRID.gap)
  })
})

describe('scrolling', () => {
  it('cuts the cells at the window and drops the ones out of it', () => {
    const view = { top: 100, height: 80 }
    expect(visiblePart({ y: 180, height: 56 }, view)).toBeNull()
    expect(visiblePart({ y: 170, height: 56 }, view)).toEqual({ top: 0, height: 10 })
    expect(visiblePart({ y: 94, height: 56 }, view)).toEqual({ top: 6, height: 50 })
  })

  it('stays within the content and does not move what already fits', () => {
    expect(clampScroll(-20, 300, 100)).toBe(0)
    expect(clampScroll(900, 300, 100)).toBe(200)
    expect(clampScroll(50, 80, 100)).toBe(0)
  })

  it('brings a cell into the window with its rim, by the shortest way', () => {
    const { cells, height } = withInset(pickLayout(PICK_GRID.columns * 4, false))
    const viewHeight = ROW * 2
    expect(scrollTo(cells[0]!, 60, viewHeight)).toBe(0)
    expect(scrollTo(cells.at(-1)!, 0, viewHeight)).toBe(height - viewHeight)
    expect(scrollTo(cells[0]!, 0, viewHeight)).toBe(0)
  })
})
