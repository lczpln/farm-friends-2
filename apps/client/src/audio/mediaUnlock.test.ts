import { describe, expect, it, vi } from 'vitest'
import { keepMediaChannel, type MediaNavigator } from './mediaUnlock'

const IPHONE = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', maxTouchPoints: 5 }
const IPAD = { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', maxTouchPoints: 5 }
const MAC = { ...IPAD, maxTouchPoints: 0 }
const ANDROID = { userAgent: 'Mozilla/5.0 (Linux; Android 15)', maxTouchPoints: 5 }

function fakeElement() {
  const element = {
    paused: true,
    loop: false,
    preload: '',
    src: '',
    setAttribute: vi.fn(),
    getAttribute: () => element.src || null,
    removeAttribute: () => {
      element.src = ''
    },
    load: vi.fn(),
    play: vi.fn(() => {
      element.paused = false
      return Promise.resolve()
    }),
    pause: vi.fn(() => {
      element.paused = true
    }),
  }
  return element
}

function setup(nav: MediaNavigator, on = true) {
  const listeners = new Map<string, () => void>()
  const element = fakeElement()
  const doc = {
    visibilityState: 'visible',
    createElement: vi.fn(() => element),
    addEventListener: (type: string, listener: () => void) => listeners.set(type, listener),
  }
  let changed: (settings: { on: boolean }) => void = () => {}
  const prefs = {
    settings: { on },
    watch: (listener: typeof changed) => {
      changed = listener
    },
  }
  const channel = keepMediaChannel(prefs, 'clip.m4a', doc as unknown as Document, nav)
  const turn = (next: boolean) => {
    prefs.settings = { on: next }
    changed(prefs.settings)
  }
  const touch = () => listeners.get('touchend')?.()
  const show = (state: 'visible' | 'hidden') => {
    doc.visibilityState = state
    listeners.get('visibilitychange')?.()
  }
  return { element, doc, touch, turn, show, channel }
}

describe('keepMediaChannel', () => {
  it.each([IPHONE, IPAD])('loops the silent clip from the first touch on iOS', (nav) => {
    const { element, touch } = setup(nav)
    expect(element.play).not.toHaveBeenCalled()
    touch()
    touch()
    expect(element.play).toHaveBeenCalledTimes(1)
    expect(element).toMatchObject({ src: 'clip.m4a', loop: true, preload: 'auto' })
  })

  it('asks iOS for a recording session only while the microphone captures (#661)', () => {
    const audioSession = { type: '' }
    const { channel, turn } = setup({ ...IPHONE, audioSession })
    const quiet = audioSession.type
    channel.setCapturing(true)
    expect(audioSession.type).toBe('play-and-record')
    turn(false)
    expect(audioSession.type).toBe('play-and-record')
    turn(true)
    channel.setCapturing(false)
    expect(audioSession.type).toBe(quiet)
  })

  it.each([MAC, ANDROID])('creates nothing elsewhere', (nav) => {
    const { doc, touch } = setup(nav)
    touch()
    expect(doc.createElement).not.toHaveBeenCalled()
  })

  it('tries a refused play() again on the next touch', () => {
    const { element, touch } = setup(IPHONE)
    element.play.mockImplementationOnce(() => Promise.reject(new Error('not allowed')))
    touch()
    touch()
    expect(element.play).toHaveBeenCalledTimes(2)
  })

  it('drops the clip when the page is hidden, and starts again on a touch once visible', () => {
    const { element, touch, show } = setup(IPHONE)
    touch()
    show('hidden')
    expect(element).toMatchObject({ paused: true, src: '' })
    show('visible')
    expect(element.play).toHaveBeenCalledTimes(1)
    touch()
    expect(element).toMatchObject({ paused: false, src: 'clip.m4a' })
  })

  it('stays stopped while the game sound is off, and starts after it is turned on', () => {
    const { element, touch, turn } = setup(IPHONE, false)
    touch()
    expect(element.play).not.toHaveBeenCalled()
    turn(true)
    touch()
    expect(element.paused).toBe(false)
    turn(false)
    expect(element).toMatchObject({ paused: true, src: '' })
  })

  it('asks for a playback session only while the sound is on, where the browser has one', () => {
    const audioSession = { type: 'auto' }
    const { turn } = setup({ ...IPHONE, audioSession })
    expect(audioSession.type).toBe('playback')
    turn(false)
    expect(audioSession.type).toBe('auto')
    const without: MediaNavigator = { ...IPHONE }
    setup(without)
    expect(without).not.toHaveProperty('audioSession')
  })
})
