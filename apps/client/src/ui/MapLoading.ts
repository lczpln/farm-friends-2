import { moonAt } from '@ff2/shared'
import type Phaser from 'phaser'
import type { ConnectionWatch } from '../net/ConnectionWatch'
import { ENTRY_TEXT, LAYOUT, TIMING } from '../constants/entry'
import { CONNECTION_TEXT, UPDATING } from '../constants/net'
import { HANGING_SIGN, MAP_LOADING } from '../constants/ui'
import { DEBUG_LIGHT_MINUTE, DEBUG_MOON } from '../debug/debugFlags'
import { brazilMinuteOfDay, daylightAt, moonlightOf } from '../world/daylight'
import { mapCurtainColours, type MapCurtainColours } from './mapCurtain'
import { ConnectionNotice } from './ConnectionNotice'
import { HangingSign } from './HangingSign'
import { entrySplash } from './entrySplash'
import { LoadingScreen, STARTUP_ASSETS, type StartupProgress } from './LoadingScreen'

export type MapSplash = boolean | StartupProgress

/** The step of a map's load the bar has reached (MAP_LOADING shares). */
export type MapLoadStep = 'joined' | 'doc'

/**
 * What a map scene (farm, village) shows while it joins its room and builds: the loading hen on her straw bar where
 * the title has them, over the map it is building, dimmed (before the map is built, the hour's colour, dark). When the server is out of reach, a paper
 * sign hanging under the bar says so while the scene tries again; the bar keeps what it reached.
 */
/** The loading curtain's colours now (the debug hour too): a trip fades the old map out straight into them. */
export function mapCurtainNow(): MapCurtainColours {
  const now = Date.now()
  const moonlight = moonlightOf((DEBUG_MOON ?? moonAt(now)).lit)
  return mapCurtainColours(daylightAt(DEBUG_LIGHT_MINUTE ?? brazilMinuteOfDay(now), undefined, undefined, moonlight))
}

export class MapLoading {
  private readonly screen: LoadingScreen
  private readonly sign: HangingSign

  private joinHint?: Phaser.Time.TimerEvent
  private notice?: ConnectionNotice
  private connection?: ConnectionWatch
  private readonly backdrop?: Phaser.GameObjects.Image[]

  private readonly startup?: StartupProgress

  /** A redirect to the map the farmer last left continues the same load. */
  get splash(): MapSplash {
    return this.startup ? this.screen.checkpoint() : !!this.backdrop
  }

  constructor(
    private readonly scene: Phaser.Scene,
    splash: MapSplash = false,
  ) {
    if (typeof splash === 'object') this.startup = splash
    if (splash) {
      this.backdrop = entrySplash(scene, MAP_LOADING.depth - 1)
      // The scene builds behind the opaque art. Hold pointer events until it is uncovered.
      scene.input.enabled = false
    }
    this.screen = new LoadingScreen(scene, {
      startup: this.startup,
      centreX: scene.scale.width / 2,
      centreY: scene.scale.height - LAYOUT.titlePromptFromBottom,
      depth: MAP_LOADING.depth,
      curtain: splash
        ? undefined
        : {
            colour: mapCurtainNow().solid,
            dimAlpha: MAP_LOADING.dimAlpha,
            revealMs: MAP_LOADING.revealMs,
            liftMs: MAP_LOADING.curtainLiftMs,
          },
    })
    this.screen.reach(this.progress(0))
    const foot = this.screen.barFoot()
    // Allow room for the full "Entrando na fazenda..." line, including the three dots.
    const width = this.startup ? foot.width + HANGING_SIGN.narrowerPx : foot.width - HANGING_SIGN.narrowerPx
    this.sign = new HangingSign(scene, foot.x, foot.y, width, MAP_LOADING.depth)
  }

  /** Keep the last few pixels until the farmer is really visible, even when the loader reports 100%. */
  private progress(share: number): number {
    return this.startup ? STARTUP_ASSETS + (0.97 - STARTUP_ASSETS) * share : share
  }

  /** The room answered: the sign of a failed try rises away. */
  reached(step: MapLoadStep): void {
    this.joinHint?.remove()
    this.notice?.hide()
    if (this.sign.isShown) this.sign.leave()
    this.screen.reach(this.progress(MAP_LOADING[step]))
  }

  /**
   * The map is built: it shows, dimmed, behind the bar (the player sees where they are going), and the rest of the bar
   * is what the scene's loader still brings in (the farmer's look, sounds).
   */
  built(connection: ConnectionWatch): void {
    if (this.splash) {
      this.connection = connection
      connection.setCovered(true)
    }
    this.screen.revealBehind()
    this.screen.reach(this.progress(MAP_LOADING.built))
    this.screen.follow(this.scene.load, this.progress(MAP_LOADING.built), this.progress(1))
  }

  /** The first join continues the title load. */
  enteringFarm(): void {
    if (this.startup) {
      this.joinHint = this.scene.time.delayedCall(TIMING.slowJoinMs, () => this.sign.say(ENTRY_TEXT.enteringFarm, true))
    }
  }

  /** The room could not be reached. */
  offline(): void {
    this.joinHint?.remove()
    if (this.splash) {
      if (this.sign.isShown) this.sign.leave()
      this.notice ??= new ConnectionNotice(
        this.scene,
        this.scene.scale.width / 2,
        this.scene.scale.height * 0.48,
        MAP_LOADING.depth,
        true,
      )
      this.notice.showOffline(false)
    } else this.sign.say(CONNECTION_TEXT.failedOnPaper)
  }

  /** The server runs another protocol version: this page is old and about to reload. */
  updating(): void {
    this.joinHint?.remove()
    this.notice?.hide()
    this.sign.say(UPDATING.text)
  }

  /** A new try is under way. */
  retrying(): void {
    if (this.notice) this.notice.showConnecting()
    else this.sign.say(ENTRY_TEXT.connecting, true)
  }

  /**
   * Everything is in: the hen reaches the bar's end (`arrived`, her sound), the loader leaves and the map fades in;
   * then `then` (its name card).
   */
  finish(then: () => void, arrived?: () => void): void {
    this.notice?.hide()
    this.sign.leave()
    if (this.backdrop) {
      const targets = this.backdrop
      this.screen.finish(() => {
        arrived?.()
        this.scene.tweens.add({
          targets,
          alpha: 0,
          duration: TIMING.loaderLeaveMs,
          onComplete: () => {
            targets.forEach((item) => item.destroy())
            this.connection?.setCovered(false)
            then()
          },
        })
      }, false)
      return
    }
    this.screen.finish(() => {
      arrived?.()
      this.scene.time.delayedCall(TIMING.loaderLeaveMs + MAP_LOADING.curtainLiftMs, then)
    })
  }
}
