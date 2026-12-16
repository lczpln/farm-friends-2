import { describe, expect, it, vi } from 'vitest'
import { CONTEXT_LOST_NOTICE } from '../constants/render'
import { guardContextLoss } from './contextLostGuard'

type Listener = (event: { preventDefault: () => void }) => void

/** The few DOM members the guard touches, so the test needs no DOM library. */
function fakeDom() {
  const listeners = new Map<string, Listener>()
  const classes = new Set<string>()
  const created: Array<Record<string, unknown>> = []
  const doc = {
    createElement: () => ({}) as Record<string, unknown>,
    body: { append: vi.fn() },
  }
  doc.createElement = () => {
    const element = {
      id: '',
      className: '',
      textContent: '',
      style: { setProperty: vi.fn() },
      classList: { add: (name: string) => classes.add(name) },
      append: vi.fn(),
      addEventListener: (type: string, listener: Listener) => listeners.set(type, listener),
    }
    created.push(element)
    return element
  }
  const canvasListeners = new Map<string, Listener>()
  const canvas = { addEventListener: (type: string, listener: Listener) => canvasListeners.set(type, listener) }
  return { doc, canvas, classes, listeners, canvasListeners, created }
}

describe('guardContextLoss', () => {
  it('shows the notice when the context is lost and reloads on a tap', () => {
    const { doc, canvas, classes, listeners, canvasListeners, created } = fakeDom()
    const reload = vi.fn()
    guardContextLoss(canvas as never, reload, doc as never)
    expect(classes.has('visible')).toBe(false)
    expect(created[0]?.id).toBe(CONTEXT_LOST_NOTICE.elementId)

    const preventDefault = vi.fn()
    canvasListeners.get('webglcontextlost')?.({ preventDefault })
    expect(preventDefault).toHaveBeenCalled()
    expect(classes.has('visible')).toBe(true)
    expect(created[3]?.textContent).toBe(CONTEXT_LOST_NOTICE.text)

    listeners.get('pointerup')?.({ preventDefault })
    expect(reload).toHaveBeenCalledOnce()
  })
})
