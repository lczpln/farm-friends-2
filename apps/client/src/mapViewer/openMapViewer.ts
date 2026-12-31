import Phaser from 'phaser'
import { TRAVEL_FADE_MS } from '../constants/camera'
import { SCENE_KEY } from '../constants/scenes'
import type { MapView } from './viewedPlace'

/** A map on show over the one the player is on. */
export interface OpenViewer {
  /** The screen darkens and the player's own map is back; `then` runs as it comes into sight. */
  close: (then?: () => void) => void
  /** Back at once, with no show: the connection fell, and the map under it says so. */
  cut: () => void
}

const { FADE_OUT_COMPLETE } = Phaser.Cameras.Scene2D.Events

/**
 * Shows a map with nobody on it over the one the player is on, to choose something there: the screen darkens, and the
 * view opens on the other place. The player's own map stays as it is underneath, unseen and untouchable, still in its
 * room; it must hold itself meanwhile (`MapScene.isShowing`).
 */
export function openMapViewer(host: Phaser.Scene, view: MapView): OpenViewer {
  const { scene, cameras, input, events } = host
  let isOpen = true
  let isClosing = false

  const leave = () => {
    isOpen = false
    events.off(Phaser.Scenes.Events.SHUTDOWN, leave)
    scene.stop(SCENE_KEY.mapViewer)
    scene.setVisible(true)
  }
  const cut = () => {
    if (!isOpen) return
    leave()
    cameras.main.resetFX()
  }
  const close = (then?: () => void) => {
    if (!isOpen || isClosing) return
    isClosing = true
    const camera = scene.get(SCENE_KEY.mapViewer).cameras.main
    camera.once(FADE_OUT_COMPLETE, () => {
      if (!isOpen) return
      leave()
      input.enabled = true
      cameras.main.fadeIn(TRAVEL_FADE_MS, 0, 0, 0)
      then?.()
    })
    camera.fadeOut(TRAVEL_FADE_MS, 0, 0, 0)
  }

  input.enabled = false
  events.once(Phaser.Scenes.Events.SHUTDOWN, leave)
  cameras.main.once(FADE_OUT_COMPLETE, () => {
    if (!isOpen) return
    scene.setVisible(false)
    scene.launch(SCENE_KEY.mapViewer, view)
  })
  cameras.main.fadeOut(TRAVEL_FADE_MS, 0, 0, 0)
  return { close, cut }
}
