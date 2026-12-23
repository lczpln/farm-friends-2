import { PICK_CARDS, PICK_GRID } from '../../constants/characterPicker'

export interface PickCellBox {
  x: number
  y: number
  width: number
  height: number
}

/** Where `count` items go in a paper `width` wide: one centred row of cards, or a grid; and how tall they are together. */
export interface PickLayout {
  cells: readonly PickCellBox[]
  width: number
  height: number
}

/** Few items are cards with the whole character (`cards` false keeps them a grid: hair reads best up close). */
export const showsCards = (count: number, cards = true): boolean => cards && count <= PICK_CARDS.most

export function pickLayout(count: number, cards = true): PickLayout {
  const { width, height, gap } = showsCards(count, cards) ? PICK_CARDS : PICK_GRID
  const columns = showsCards(count, cards) ? count : PICK_GRID.columns
  const cells = Array.from({ length: count }, (_, index) => ({
    x: (index % columns) * (width + gap),
    y: Math.floor(index / columns) * (height + gap),
    width,
    height,
  }))
  const rows = Math.ceil(count / columns)
  return { cells, width: columns * (width + gap) - gap, height: rows * (height + gap) - gap }
}

/** The part of a cell inside a window `viewHeight` tall that shows the content from `scroll` down; null when none is. */
export function visiblePart(
  cell: { y: number; height: number },
  scroll: number,
  viewHeight: number,
): { top: number; height: number } | null {
  const top = Math.max(0, scroll - cell.y)
  const bottom = Math.min(cell.height, scroll + viewHeight - cell.y)
  return bottom > top ? { top, height: bottom - top } : null
}

export const clampScroll = (scroll: number, contentHeight: number, viewHeight: number): number =>
  Math.round(Math.min(Math.max(0, scroll), Math.max(0, contentHeight - viewHeight)))

/** The least scroll from `scroll` that shows the whole cell. */
export function scrollTo(cell: { y: number; height: number }, scroll: number, viewHeight: number): number {
  if (cell.y < scroll) return cell.y
  return Math.max(scroll, cell.y + cell.height - viewHeight)
}
