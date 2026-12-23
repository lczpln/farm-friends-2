import { describe, expect, it, vi } from 'vitest'
import { keepAwakeBehindPage } from './awakeBehindPage'

vi.mock('phaser', () => ({ default: { Core: { Events: { BLUR: 'blur', FOCUS: 'focus' } } } }))

function setup() {
  const listeners = new Map<string, () => void>()
  const target = {
    addEventListener: (type: string, listener: () => void) => listeners.set(type, listener),
    removeEventListener: (type: string) => listeners.delete(type),
  }
  const doc = { ...target, visibilityState: 'visible' }
  const win = { ...target, document: doc, focus: vi.fn() }
  const sound = { pauseOnBlur: true }
  /** Each event the game got, with whether the sound manager would act on it. */
  const heard: string[] = []
  const game = { sound, events: { emit: (event: string) => heard.push(sound.pauseOnBlur ? `${event}+sound` : event) } }
  const end = keepAwakeBehindPage(game, win as unknown as Window)
  const see = (state: 'visible' | 'hidden') => {
    doc.visibilityState = state
    listeners.get('visibilitychange')?.()
  }
  return { listeners, win, sound, heard, end, see }
}

describe('keepAwakeBehindPage', () => {
  it('gives the loop its focus back when the page takes it, and never pauses the sound', () => {
    const { listeners, sound, heard } = setup()
    expect(sound.pauseOnBlur).toBe(false)
    listeners.get('blur')?.()
    expect(heard).toEqual(['focus'])
  })

  it('goes quiet with the whole page hidden and comes back with it', () => {
    const { listeners, sound, heard, see } = setup()
    see('hidden')
    listeners.get('blur')?.()
    see('visible')
    expect(heard).toEqual(['blur+sound', 'focus+sound'])
    expect(sound.pauseOnBlur).toBe(false)
  })

  it('leaves the game as it was once the page is closed', () => {
    const { listeners, win, sound, end } = setup()
    end()
    expect(sound.pauseOnBlur).toBe(true)
    expect(listeners.size).toBe(0)
    expect(win.focus).toHaveBeenCalledOnce()
  })
})
