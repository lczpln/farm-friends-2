import type Phaser from 'phaser'
import { describe, expect, it } from 'vitest'
import { coverScreen } from './coverScreen'

const pointer = {} as Phaser.Input.Pointer

describe('coverScreen', () => {
  it('asks only the cover and what is above it, until it is uncovered', () => {
    const piece = { depth: 1 }
    const cover = { depth: 5 }
    const button = { depth: 0, parentContainer: { depth: 9 } }
    const input = {
      _list: [piece, cover, button],
      hitTestPointer() {
        return this._list
      },
    }
    const uncover = coverScreen({ input } as unknown as Phaser.Scene, cover as unknown as Phaser.GameObjects.Zone)
    expect(input.hitTestPointer.call(input)).toEqual([cover, button])
    expect(input._list).toEqual([piece, cover, button])
    uncover()
    expect((input as unknown as Phaser.Input.InputPlugin).hitTestPointer(pointer)).toEqual([piece, cover, button])
  })
})
