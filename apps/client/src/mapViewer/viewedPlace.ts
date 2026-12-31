import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import type { WorkEffects } from '../farm/WorkEffects'
import type { CameraPan } from '../input/CameraPan'
import type { LaidMap } from '../scenes/base/layTiledMap'
import type { StoodMap } from '../scenes/base/standMap'
import type { Toast } from '../ui/kit/Toast'
import type { MapCamera } from '../view/MapCamera'
import type { PieceArtFrame } from '../world/PieceLayer'

/** A map on show with nobody on it, and all one needs to point at things there. */
export interface MapStage extends StoodMap, Pick<LaidMap, 'map' | 'ground'> {
  scene: Phaser.Scene
  camera: MapCamera
  pan: Pick<CameraPan, 'consumedGesture'>
  audio: GameAudio
  effects: WorkEffects
  toast: Toast
}

/** A place that can be looked at from another map: how it is laid and what stands on it beside the map's own pieces. */
export interface ViewedPlace {
  now: () => number
  lay: (scene: Phaser.Scene) => LaidMap
  artFrame?: PieceArtFrame
  /** Before the light, so that all it adds is lit. */
  furnish?: (stage: Omit<MapStage, 'camera' | 'pan'>) => void
}

/** What is chosen on the map on show. It draws and hears its own taps; the viewer only gives it the map. */
export interface MapChoice {
  update: (deltaMs: number) => void
  /** Whether one finger moves the view, or belongs to what is in hand. Two always do. */
  readonly pansWithOneFinger: boolean
}

export interface MapView {
  place: ViewedPlace
  /** The map stands, still in the dark: what is chosen there begins, with the view where it matters. */
  choose: (stage: MapStage) => MapChoice
  /** What the choice sounds like. */
  sounds: readonly string[]
}
