import { describe, expect, it, vi } from 'vitest'
import { keepLoopFocused } from './loopFocus'

function setup(inFocus: boolean) {
  const listeners = new Map<string, () => void>()
  const doc = {
    visibilityState: 'visible',
    addEventListener: (type: string, listener: () => void) => listeners.set(type, listener),
  }
  const game = { hasFocus: false, loop: { inFocus, focus: vi.fn() } }
  keepLoopFocused(game, doc as unknown as Document)
  return { game, doc, listeners }
}

describe('keepLoopFocused', () => {
  it('refocuses a loop that stayed out of focus on a touch and on the page turning visible', () => {
    const { game, listeners } = setup(false)
    listeners.get('pointerdown')?.()
    expect(game.loop.focus).toHaveBeenCalledTimes(1)
    expect(game.hasFocus).toBe(true)
    listeners.get('visibilitychange')?.()
    expect(game.loop.focus).toHaveBeenCalledTimes(2)
  })

  it('leaves a focused loop alone and ignores the page turning hidden', () => {
    const { game, doc, listeners } = setup(true)
    listeners.get('pointerdown')?.()
    expect(game.loop.focus).not.toHaveBeenCalled()
    game.loop.inFocus = false
    doc.visibilityState = 'hidden'
    listeners.get('visibilitychange')?.()
    expect(game.loop.focus).not.toHaveBeenCalled()
  })
})
