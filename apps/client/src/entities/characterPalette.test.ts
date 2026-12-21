import { expect, it } from 'vitest'
import { restoreColours } from './characterPalette'

it('resolves opaque little-endian indices in place, preserving transparent and partial alpha RGB', () => {
  const bytes = Buffer.alloc(258 * 4)
  bytes.set([15, 2, 33, 0], 0)
  bytes.set([104, 98, 1, 138], 257 * 4)
  const pixels = new Uint8Array([1, 1, 0, 255, 0, 0, 0, 255])
  restoreColours(pixels, bytes.toString('base64'))
  expect([...pixels]).toEqual([104, 98, 1, 138, 15, 2, 33, 0])
})

it('rejects an incompatible palette or malformed index image', () => {
  expect(() => restoreColours(new Uint8Array([1, 0, 0, 255]), 'AQIDBA==')).toThrow()
  expect(() => restoreColours(new Uint8Array([0, 0, 0, 255]), 'AQID')).toThrow()
  expect(() => restoreColours(new Uint8Array([0, 0, 0, 0]), 'AQIDBA==')).toThrow()
})
