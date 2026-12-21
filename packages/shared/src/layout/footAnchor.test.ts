import { expect, it } from 'vitest'
import { cellsOfPiece } from '../wilds/growthGround'
import { footAnchor } from './footAnchor'

it('translates an irregular footprint without filling its missing corner or moving its pivot on a second snap', () => {
  // Two full tiles across, with a quarter-tile pivot: neither a corner nor a centre works.
  const shape = [
    { x: -0.25, y: -0.25 },
    { x: 1.75, y: -0.25 },
    { x: 1.75, y: 0.75 },
    { x: 0.75, y: 0.75 },
    { x: 0.75, y: 1.75 },
    { x: -0.25, y: 1.75 },
  ]
  const position = footAnchor(shape, { x: 8.5, y: 6.5 })
  expect(position).toEqual({ x: 8.25, y: 6.25 })
  expect(footAnchor(shape, position)).toEqual(position)
  const footprint = shape.map((p) => ({ x: position.x + p.x, y: position.y + p.y }))
  expect(cellsOfPiece({ position, footprint })).toEqual([
    { u: 8, v: 6 },
    { u: 9, v: 6 },
    { u: 8, v: 7 },
  ])
})
