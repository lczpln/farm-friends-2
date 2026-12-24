import { expect, it } from 'vitest'
import { paint } from './characterPalette'

it('paints the numbers of a picture in place, past 255, leaving what is clear clear', () => {
  const colours = Buffer.alloc(258 * 4)
  colours.set([15, 2, 33, 255], 4)
  colours.set([104, 98, 1, 138], 257 * 4)
  const pixels = new Uint8Array([1, 1, 0, 255, 0, 0, 0, 0, 1, 0, 0, 255])
  paint(pixels, colours.toString('base64'))
  expect([...pixels]).toEqual([104, 98, 1, 138, 0, 0, 0, 0, 15, 2, 33, 255])
})

it('refuses a palette that is not of its picture', () => {
  expect(() => paint(new Uint8Array([1, 0, 0, 255]), 'AQIDBA==')).toThrow()
  expect(() => paint(new Uint8Array([0, 0, 0, 255]), 'AQID')).toThrow()
})
