import type Phaser from 'phaser'
import { ENTRY_TEXT, LAYOUT } from '../constants/entry'
import { ENTRY_SCENE } from '../constants/entryArt'
import { CONNECTION_TEXT } from '../constants/net'
import { HANGING_SIGN, MAP_LOADING } from '../constants/ui'
import { DEBUG_LIGHT_MINUTE } from '../debug/debugFlags'
import { brazilMinuteOfDay, daylightAt } from '../world/daylight'
import { HangingSign } from './HangingSign'
import { LoadingScreen } from './LoadingScreen'

/** The step of a map's load the bar has reached (MAP_LOADING shares). */
export type MapLoadStep = 'joined' | 'doc'

/**
 * What a map scene (farm, village) shows while it joins its room and builds: the loading hen on her straw bar where
 * the title has them, over the title's picture in the hour's colour, dimmed. When the server is out of reach, a paper
 * sign hanging under the bar says so while the scene tries again; the bar keeps what it reached.
 */
export class MapLoading {
  private readonly screen: LoadingScreen
  private readonly sign: HangingSign

  constructor(scene: Phaser.Scene) {
    const minute = DEBUG_LIGHT_MINUTE ?? brazilMinuteOfDay(Date.now())
    this.screen = new LoadingScreen(scene, {
      centreX: scene.scale.width / 2,
      centreY: scene.scale.height - LAYOUT.titlePromptFromBottom,
      depth: MAP_LOADING.depth,
      curtain: {
        picture: ENTRY_SCENE.titleBackdrop,
        tint: daylightAt(minute).colour,
        dimAlpha: MAP_LOADING.dimAlpha,
        liftMs: MAP_LOADING.curtainLiftMs,
      },
    })
    const foot = this.screen.barFoot()
    this.sign = new HangingSign(scene, foot.x, foot.y, foot.width - HANGING_SIGN.narrowerPx, MAP_LOADING.depth)
  }

  /** The room answered: the sign of a failed try rises away. */
  reached(step: MapLoadStep): void {
    if (this.sign.isShown) this.sign.leave()
    this.screen.reach(MAP_LOADING[step])
  }

  /** The map is built: the rest of the bar is what the scene's loader still brings in (the farmer's look, sounds). */
  built(scene: Phaser.Scene): void {
    this.screen.reach(MAP_LOADING.built)
    this.screen.follow(scene.load, MAP_LOADING.built, 1)
  }

  /** The room could not be reached. */
  offline(): void {
    this.sign.say(CONNECTION_TEXT.failedOnPaper)
  }

  /** A new try is under way. */
  retrying(): void {
    this.sign.say(ENTRY_TEXT.connecting, true)
  }

  /** Everything is in: the hen reaches the bar's end, the loader leaves and the map fades in; then `then`. */
  finish(then: () => void): void {
    this.sign.leave()
    this.screen.finish(then)
  }
}
