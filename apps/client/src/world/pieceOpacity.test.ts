import { expect, it } from 'vitest'
import { picturePoint } from './pieceOpacity'

it('finds a world point in the picture of a tree lying on its side', () => {
  const tree = { x: 100, y: 200, rotation: 0, displayOriginX: 30, displayOriginY: 90 }
  expect(picturePoint(tree, 100, 140)).toEqual({ x: 30, y: 30 })
  // Fallen to the right, what was 60 px over its foot lies 60 px right of it.
  const { x, y } = picturePoint({ ...tree, rotation: Math.PI / 2 }, 160, 200)
  expect(x).toBeCloseTo(30)
  expect(y).toBeCloseTo(30)
})
