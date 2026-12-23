import { AUDIO_SESSION_TYPE, DESKTOP_IPAD_USER_AGENT, IOS_USER_AGENT } from '../constants/mediaUnlock'
import { RESUME_GESTURES } from '../constants/resume'
import type { SoundSettings } from './soundSettings'

/** The `SoundPrefs` members this module touches. */
export interface SoundSwitch {
  readonly settings: Pick<SoundSettings, 'on'>
  watch: (listener: (settings: Pick<SoundSettings, 'on'>) => void) => void
}

/** The navigator members this module touches; `audioSession` (Safari 17+) is missing from the DOM typings. */
export interface MediaNavigator {
  userAgent: string
  maxTouchPoints: number
  audioSession?: { type: string }
}

/** Tells the phone what the page's sound is for. */
export interface MediaChannel {
  /** The microphone is about to open, or closed again. */
  setCapturing: (capturing: boolean) => void
}

const NO_CHANNEL: MediaChannel = { setCapturing: () => undefined }

export function isIos({ userAgent, maxTouchPoints }: MediaNavigator): boolean {
  return IOS_USER_AGENT.test(userAgent) || (DESKTOP_IPAD_USER_AGENT.test(userAgent) && maxTouchPoints > 1)
}

/**
 * iOS mutes Web Audio with the ringer switch unless the page is playing media (#658). While the game's sound is on,
 * loop a silent `<audio>` element, started by a touch (iOS allows no other way), so the game is heard on the media
 * channel. Hidden or muted, the element stops and drops its file: no lock screen controls, nothing in the background.
 * Elsewhere nothing is created.
 */
export function keepMediaChannel(
  prefs: SoundSwitch,
  clipUrl: string,
  doc: Document = document,
  nav: MediaNavigator = navigator,
): MediaChannel {
  if (!isIos(nav)) return NO_CHANNEL

  const element = doc.createElement('audio')
  element.setAttribute('playsinline', '')
  element.loop = true
  element.preload = 'auto'

  const start = () => {
    if (!prefs.settings.on || doc.visibilityState !== 'visible' || !element.paused) return
    if (!element.getAttribute('src')) element.src = clipUrl
    // A refused play() is ignored: the next touch tries again.
    element.play().catch(() => undefined)
  }
  const stop = () => {
    if (!element.getAttribute('src')) return
    element.pause()
    element.removeAttribute('src')
    element.load()
  }
  let capturing = false
  const setSession = () => {
    if (!nav.audioSession) return
    const { on } = prefs.settings
    nav.audioSession.type = AUDIO_SESSION_TYPE[capturing ? 'capturing' : on ? 'on' : 'off']
  }
  const followSound = (on: boolean) => {
    setSession()
    if (!on) stop()
  }

  followSound(prefs.settings.on)
  prefs.watch((settings) => followSound(settings.on))
  for (const gesture of RESUME_GESTURES) doc.addEventListener(gesture, start, { capture: true, passive: true })
  doc.addEventListener('visibilitychange', () => {
    if (doc.visibilityState === 'hidden') stop()
  })
  return {
    setCapturing: (next) => {
      capturing = next
      setSession()
    },
  }
}
