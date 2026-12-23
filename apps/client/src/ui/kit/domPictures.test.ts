import { describe, expect, it } from 'vitest'
import { spans } from './domPictures'

describe('spans', () => {
  it('repeats the inside between two whole corners, cutting only its last piece', () => {
    expect(spans(400, 324, 12, 288)).toEqual([
      { at: 0, from: 0, size: 12 },
      { at: 12, from: 12, size: 288 },
      { at: 300, from: 12, size: 88 },
      { at: 388, from: 312, size: 12 },
    ])
  })
})
