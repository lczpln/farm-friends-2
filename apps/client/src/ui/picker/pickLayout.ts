import { PICK_CARDS, PICK_GRID, PICK_SCROLL } from '../../constants/characterPicker'

export interface PickCellBox {
  x: number
  y: number
  width: number
  height: number
}

/** Where `count` items go in a paper `width` wide: one row of cards, or a grid; how wide a full row is and how tall they are together. */
export interface PickLayout {
  cells: readonly PickCellBox[]
  width: number
  height: number
}

/** Few items are cards with the whole character (`cards` false keeps them a grid: hair reads best up close). */
export const showsCards = (count: number, cards = true): boolean => cards && count <= PICK_CARDS.most

export function pickLayout(count: number, cards = true, cellHeight?: number): PickLayout {
  const { width, gap, ...size } = showsCards(count, cards) ? PICK_CARDS : PICK_GRID
  const height = cellHeight ?? size.height
  const columns = showsCards(count, cards) ? PICK_CARDS.most : PICK_GRID.columns
  const cells = Array.from({ length: count }, (_, index) => ({
    x: (index % columns) * (width + gap),
    y: Math.floor(index / columns) * (height + gap),
    width,
    height,
  }))
  const rows = Math.ceil(count / columns)
  return { cells, width: columns * (width + gap) - gap, height: rows * (height + gap) - gap }
}

/** The layout with the inset a scrolling window needs over its first row and under its last. */
export function withInset({ cells, width, height }: PickLayout): PickLayout {
  const { inset } = PICK_SCROLL
  return { cells: cells.map((cell) => ({ ...cell, y: cell.y + inset })), width, height: height + 2 * inset }
}

/** The part of a picture (its own rows, from its top) inside the window; null when none is. */
export function visiblePart(
  picture: { y: number; height: number },
  view: { top: number; height: number },
): { top: number; height: number } | null {
  const top = Math.max(0, view.top - picture.y)
  const bottom = Math.min(picture.height, view.top + view.height - picture.y)
  return bottom > top ? { top, height: bottom - top } : null
}

export const clampScroll = (scroll: number, contentHeight: number, viewHeight: number): number =>
  Math.round(Math.min(Math.max(0, scroll), Math.max(0, contentHeight - viewHeight)))

/** The least scroll from `scroll` that shows the whole cell, its rim too. */
export function scrollTo(cell: { y: number; height: number }, scroll: number, viewHeight: number): number {
  const { inset } = PICK_SCROLL
  if (cell.y - inset < scroll) return cell.y - inset
  return Math.max(scroll, cell.y + cell.height + inset - viewHeight)
}
