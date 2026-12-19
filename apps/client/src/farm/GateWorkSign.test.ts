import type Phaser from 'phaser'
import { describe, expect, it, vi } from 'vitest'
import { GateWorkSign } from './GateWorkSign'

function fixture() {
  const board = {
    originX: 0.4,
    originY: 0.5,
    width: 100,
    height: 80,
    y: 0,
    setOrigin: vi.fn().mockReturnThis(),
    setDepth: vi.fn().mockReturnThis(),
    setPosition: vi.fn((_: number, y: number) => {
      board.y = y
      return board
    }),
    setAlpha: vi.fn().mockReturnThis(),
    setAngle: vi.fn().mockReturnThis(),
    destroy: vi.fn(),
  }
  const image = vi.fn(() => board)
  const tweens = { add: vi.fn(), killTweensOf: vi.fn() }
  const scene = { add: { image }, tweens } as unknown as Phaser.Scene
  const gates = [
    { x: 84, y: 92, depth: 102 },
    { x: 116, y: 108, depth: 118 },
  ] as Phaser.GameObjects.Image[]
  return { board, image, tweens, sign: new GateWorkSign(scene, gates) }
}

describe('GateWorkSign', () => {
  it('hangs one board on the shared foot and swings about the ropes', () => {
    const { sign, image, board, tweens } = fixture()
    sign.show()
    sign.show()
    expect(image).toHaveBeenCalledExactlyOnceWith(100, 100, 'pecas', 'placa-arrumando')
    expect(board.setDepth).toHaveBeenCalledWith(118)
    const [x, y] = board.setPosition.mock.calls[0]!
    expect(board.setOrigin).toHaveBeenCalledWith(
      board.originX + (x - 100) / board.width,
      board.originY + (y - 100) / board.height,
    )
    expect(board.setAngle).toHaveBeenCalledWith(-8)
    expect(tweens.add).toHaveBeenCalledExactlyOnceWith({
      targets: board,
      angle: 0,
      duration: 400,
      ease: 'Back.easeOut',
    })
  })

  it('interrupts a swing, lifts while fading and releases the image only on completion', () => {
    const { sign, board, tweens } = fixture()
    sign.show()
    sign.hide()
    sign.hide()
    expect(tweens.killTweensOf).toHaveBeenCalledExactlyOnceWith(board)
    const fade = tweens.add.mock.calls[1]![0]
    expect(fade).toMatchObject({ targets: board, y: board.y - 6, alpha: 0, duration: 200 })
    expect(board.destroy).not.toHaveBeenCalled()
    fade.onComplete()
    expect(board.destroy).toHaveBeenCalledOnce()
  })

  it('cancels a pending removal and restores the same board at full opacity', () => {
    const { sign, board, image, tweens } = fixture()
    sign.show()
    sign.hide()
    sign.show()
    expect(image).toHaveBeenCalledOnce()
    expect(tweens.killTweensOf).toHaveBeenCalledTimes(2)
    expect(board.setAlpha).toHaveBeenLastCalledWith(1)
    expect(board.setPosition).toHaveBeenCalledTimes(2)
  })
})
