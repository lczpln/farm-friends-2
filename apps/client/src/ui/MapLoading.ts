import type Phaser from 'phaser'
import { TRAVEL_FADE_MS } from '../constants/camera'
import { CONNECTION_TEXT } from '../constants/net'
import { MAP_LOADING } from '../constants/ui'
import { ConnectionNotice } from './ConnectionNotice'
import { LoadingScreen } from './LoadingScreen'

/** The step of a map's load the bar has reached (MAP_LOADING shares). */
export type MapLoadStep = 'joined' | 'doc'

/**
 * What a map scene (farm, village) shows while it joins its room and builds: the loading hen on her straw bar over a
 * black curtain, centred on the screen. When the server is out of reach, the paper notice under the bar says so while
 * the scene tries again; the bar keeps what it reached.
 */
export class MapLoading {
  private readonly screen: LoadingScreen
  private notice: ConnectionNotice | undefined

  constructor(private readonly scene: Phaser.Scene) {
    this.screen = new LoadingScreen(scene, {
      centreX: scene.scale.width / 2,
      centreY: scene.scale.height / 2,
      depth: MAP_LOADING.depth,
      curtain: { colour: MAP_LOADING.curtainColour, liftMs: TRAVEL_FADE_MS },
    })
  }

  /** The room answered: the notice of a failed try is no longer true. */
  reached(step: MapLoadStep): void {
    this.dropNotice()
    this.screen.reach(MAP_LOADING[step])
  }

  /** The map is built: the rest of the bar is what the scene's loader still brings in (the farmer's look, sounds). */
  built(): void {
    this.screen.reach(MAP_LOADING.built)
    this.screen.follow(this.scene.load, MAP_LOADING.built, 1)
  }

  /** The room could not be reached; `retrying` shows the try under way again. */
  offline(): void {
    const again = this.notice !== undefined
    this.notice ??= new ConnectionNotice(
      this.scene,
      this.scene.scale.width / 2,
      this.scene.scale.height / 2 + MAP_LOADING.noticeBelowPx,
      MAP_LOADING.depth,
    )
    this.notice.container.setScrollFactor(0)
    this.notice.showOffline(again, CONNECTION_TEXT.failedOnPaper)
  }

  retrying(): void {
    this.notice?.showConnecting()
  }

  /** Everything is in: the hen reaches the bar's end, the loader leaves and the map fades in; then `then`. */
  finish(then: () => void): void {
    this.dropNotice()
    this.screen.finish(then)
  }

  private dropNotice(): void {
    this.notice?.destroy()
    this.notice = undefined
  }
}
