import { expect, it } from 'vitest'
import { groundMask, markBox } from './groundMark'
import type { GroundCell } from './moveCells'

const EDGE = { contour: 1, line: 2 }

/** The mark as one letter a px: '.' outside, 'c' contour, 'l' line, 'f' inside. */
function drawn(cells: GroundCell[]): string[] {
  const box = markBox(cells)
  const mask = groundMask(cells, box, EDGE)
  const px = [...mask].map((kind) => '.clf'[kind]).join('')
  return Array.from({ length: box.height }, (_, y) => px.slice(y * box.width, (y + 1) * box.width))
}

const block = (columns: number, rows: number): GroundCell[] =>
  Array.from({ length: columns * rows }, (_, i) => ({ column: i % columns, row: Math.floor(i / columns) }))

it('draws the ground of a thing as one shape, its edge a 2:1 stair round the whole of it', () => {
  const rows = drawn(block(2, 2))
  expect(rows).toHaveLength(16)
  expect(rows[0]).toBe('...............cc...............')
  expect(rows[1]).toBe('.............ccllcc.............')
  expect(rows[7]).toMatch(/^\.ccl+f+l+cc\.$/)
  // No line of a cell shows inside.
  expect(rows.every((row) => !/f[^f]+f/.test(row))).toBe(true)
})

it('goes round a shape with a corner taken out, and never across it', () => {
  const corner = block(6, 6).filter(({ column, row }) => column < 3 || row < 3)
  const cut = drawn(corner)
  // The corner nearest the eye is the one missing.
  expect(cut.at(-1)![cut[0]!.length / 2]).toBe('.')
  // Every covered px beside the outside belongs to the contour.
  cut.forEach((row, y) =>
    [...row].forEach((px, x) => {
      const beside = [cut[y - 1]?.[x], cut[y + 1]?.[x], row[x - 1], row[x + 1]]
      if (px !== '.' && beside.some((near) => near === undefined || near === '.')) expect(px).toBe('c')
    }),
  )
})
