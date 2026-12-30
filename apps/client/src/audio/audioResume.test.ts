import { describe, expect, it, vi } from 'vitest'
import { keepAudioRunning } from './audioResume'

function setup(state: string) {
  const listeners = new Map<string, () => void>()
  const doc = {
    visibilityState: 'visible',
    addEventListener: (type: string, listener: () => void) => listeners.set(type, listener),
  }
  const contextListeners = new Map<string, () => void>()
  const context = {
    state,
    resume: vi.fn(() => Promise.resolve()),
    addEventListener: (type: string, listener: () => void) => contextListeners.set(type, listener),
  }
  keepAudioRunning(context, doc as unknown as Document)
  return { context, doc, listeners, contextListeners }
}

describe('keepAudioRunning', () => {
  it.each(['suspended', 'interrupted'])('resumes a %s context on every touch', (state) => {
    const { context, listeners } = setup(state)
    listeners.get('pointerdown')?.()
    listeners.get('touchend')?.()
    expect(context.resume).toHaveBeenCalledTimes(2)
  })

  it('does not resume a running context', () => {
    const { context, listeners } = setup('running')
    listeners.get('keydown')?.()
    expect(context.resume).not.toHaveBeenCalled()
  })

  it('tries again when the system suspends it while the page is visible, and survives a refusal', () => {
    const { context, doc, contextListeners } = setup('interrupted')
    context.resume.mockRejectedValue(new Error('not allowed'))
    contextListeners.get('statechange')?.()
    expect(context.resume).toHaveBeenCalledTimes(1)
    doc.visibilityState = 'hidden'
    contextListeners.get('statechange')?.()
    expect(context.resume).toHaveBeenCalledTimes(1)
  })

  it('resumes sound on return to the page, even before another touch', () => {
    const { context, doc, listeners } = setup('suspended')
    doc.visibilityState = 'hidden'
    listeners.get('visibilitychange')?.()
    expect(context.resume).not.toHaveBeenCalled()
    doc.visibilityState = 'visible'
    listeners.get('visibilitychange')?.()
    expect(context.resume).toHaveBeenCalledOnce()
  })
})
