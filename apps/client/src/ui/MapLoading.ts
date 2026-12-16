import type Phaser from 'phaser'
import { ENTRY_TEXT, LAYOUT, TIMING } from '../constants/entry'
import { CONNECTION_TEXT, UPDATING } from '../constants/net'
import { HANGING_SIGN, MAP_LOADING } from '../constants/ui'
import { DEBUG_LIGHT_MINUTE } from '../debug/debugFlags'
import { brazilMinuteOfDay, daylightAt } from '../world/daylight'
import { mapCurtainColours, type MapCurtainColours } from './mapCurtain'
import { HangingSign } from './HangingSign'
import { LoadingScreen } from './LoadingScreen'

/** The step of a map's load the bar has reached (MAP_LOADING shares). */
export type MapLoadStep = 'joined' | 'doc'

/**
 * What a map scene (farm, village) shows while it joins its room and builds: the loading hen on her straw bar where
 * the title has them, over the map it is building, dimmed (before the map is built, the hour's colour, dark). When the server is out of reach, a paper
 * sign hanging under the bar says so while the scene tries again; the bar keeps what it reached.
 */
/** The loading curtain's colours now (the debug hour too): a trip fades the old map out straight into them. */
export function mapCurtainNow(): MapCurtainColours {
  return mapCurtainColours(daylightAt(DEBUG_LIGHT_MINUTE ?? brazilMinuteOfDay(Date.now())))
}

export class MapLoading {
  private readonly screen: LoadingScreen
  private readonly sign: HangingSign

  constructor(private readonly scene: Phaser.Scene) {
    this.screen = new LoadingScreen(scene, {
      centreX: scene.scale.width / 2,
      centreY: scene.scale.height - LAYOUT.titlePromptFromBottom,
      depth: MAP_LOADING.depth,
      curtain: {
        colour: mapCurtainNow().solid,
        dimAlpha: MAP_LOADING.dimAlpha,
        revealMs: MAP_LOADING.revealMs,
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

  /**
   * The map is built: it shows, dimmed, behind the bar (the player sees where they are going), and the rest of the bar
   * is what the scene's loader still brings in (the farmer's look, sounds).
   */
  built(): void {
    this.screen.revealBehind()
    this.screen.reach(MAP_LOADING.built)
    this.screen.follow(this.scene.load, MAP_LOADING.built, 1)
  }

  /** The room could not be reached. */
  offline(): void {
    this.sign.say(CONNECTION_TEXT.failedOnPaper)
  }

  /** The server runs another protocol version: this page is old and about to reload. */
  updating(): void {
    this.sign.say(UPDATING.text)
  }

  /** A new try is under way. */
  retrying(): void {
    this.sign.say(ENTRY_TEXT.connecting, true)
  }

  /**
   * Everything is in: the hen reaches the bar's end (`arrived`, her sound), the loader leaves and the map fades in;
   * then `then` (its name card).
   */
  finish(then: () => void, arrived?: () => void): void {
    this.sign.leave()
    this.screen.finish(() => {
      arrived?.()
      this.scene.time.delayedCall(TIMING.loaderLeaveMs + MAP_LOADING.curtainLiftMs, then)
    })
  }
}
