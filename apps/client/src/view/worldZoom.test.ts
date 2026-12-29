import { CollisionGrid, tileToWorld, vec2 } from '@ff2/shared'
import { expect, it } from 'vitest'
import { clampFocus, clampZoom, farZoomAt, pivotShift } from './worldZoom'

it('limits the camera to the approved overview and the original framing', () => {
  expect(clampZoom(0.2)).toBe(0.67)
  expect(clampZoom(0.82)).toBe(0.82)
  expect(clampZoom(1.2)).toBe(1)
  // A room already shrunk past the far view gets no smaller; one a little shrunk may back off a little.
  expect(clampZoom(0.2, farZoomAt(0.5))).toBe(1)
  expect(clampZoom(0.2, farZoomAt(0.8))).toBeCloseTo(0.8375)
})

it('keeps the world point under the fingers while translating and pinching', () => {
  const centre = 180
  const focus = -220
  const world = focus + (120 - centre) / 0.89
  const next = focus - pivotShift(120, 90, centre, 0.89, 0.67)
  expect((world - next) * 0.67 + centre).toBeCloseTo(90)
  expect(pivotShift(180, 180, centre, 1, 0.67)).toBe(0)
  expect(pivotShift(30, 97, centre, 0.67, 0.67)).toBeCloseTo(100)
})

it('clamps the focus to the diamond, including rectangular maps', () => {
  const grid = new CollisionGrid(18, 36)
  const point = (u: number, v: number) => tileToWorld(u, v, vec2())
  const outside = point(-6, 44)
  expect(clampFocus(outside.x, outside.y, grid)).toEqual(point(0, 36))
  const inside = point(17, 25)
  expect(clampFocus(inside.x, inside.y, grid)).toEqual(inside)
  // A room drawn at half its size ends at half the distance.
  const end = point(0, 36)
  expect(clampFocus(outside.x, outside.y, grid, 0.5)).toEqual({ x: end.x / 2, y: end.y / 2 })
})
