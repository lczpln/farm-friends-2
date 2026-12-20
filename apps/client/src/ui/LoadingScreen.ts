import Phaser from 'phaser'
import { LOADING_HEN, TIMING } from '../constants/entry'
import { LoadingBar } from './LoadingBar'
import { LoadingHen } from './LoadingHen'

/** Reserve the last part of the title bar for authentication and the first playable map. */
export const STARTUP_ASSETS = 0.7
export type StartupProgress = { henOffset: number }

export interface LoadingScreenOptions {
  startup?: StartupProgress
  centreX: number
  centreY: number
  /** The bar's depth; the hen and her specks draw just over it. */
  depth: number
  /** A curtain under the bar hides what the scene builds behind it. None on the title, whose picture shows from the start. */
  curtain?: LoadingCurtain
}

/**
 * The curtain: a solid `colour` over what the scene builds, with black at `dimAlpha` over that. Once the scene is
 * built the solid colour fades away over `revealMs` (the place shows, dimmed, behind the bar); once the bar and the
 * hen have left the dim lifts over `liftMs`.
 */
export interface LoadingCurtain {
  colour: number
  dimAlpha: number
  revealMs: number
  liftMs: number
}

/**
 * Every load in the game looks the same: the straw loading bar with the hen walking after the straw's edge and pecking
 * at it. The bar follows the real progress and never goes back; once done, the hen reaches the bar's end and the bar
 * and she leave together (she never stands on air).
 */
export class LoadingScreen {
  private readonly bar: LoadingBar
  private readonly hen: LoadingHen
  private readonly curtain: { solid: Phaser.GameObjects.Rectangle; dim: Phaser.GameObjects.Rectangle } | undefined
  private stopFollowing: (() => void) | undefined
  private finishing = false

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly options: LoadingScreenOptions,
  ) {
    this.curtain = options.curtain ? this.addCurtain(options.curtain, options.depth - 1) : undefined
    this.bar = new LoadingBar(scene, options.centreX, options.centreY, options.depth)
    this.bar.set(0)
    const bar = this.bar
    this.hen = new LoadingHen(
      scene,
      {
        startX: bar.innerLeft() + (options.startup?.henOffset ?? 0),
        footY: bar.top() + LOADING_HEN.footIntoBarPx,
        edgeX: () => bar.fillEdgeX(),
      },
      options.depth + 1,
    )
  }

  /** Preserve the hen's actual position, even if she is still chasing a fast download. */
  checkpoint(): StartupProgress {
    return { henOffset: this.hen.state().x - this.bar.innerLeft() }
  }

  /** The bar's foot: its centre, bottom edge and width (canvas px), where a sign can hang. */
  barFoot(): { x: number; y: number; width: number } {
    return { x: this.bar.centreX(), y: this.bar.bottom(), width: this.bar.width() }
  }

  /** What the scene built is in place: it shows, dimmed, behind the bar. */
  revealBehind(): void {
    const solid = this.curtain?.solid
    if (!solid || !solid.active) return
    this.scene.tweens.add({
      targets: solid,
      alpha: 0,
      duration: this.options.curtain?.revealMs,
      onComplete: () => solid.destroy(),
    })
  }

  /** The load has come this far (0 to 1); a share below the bar's is ignored. */
  reach(share: number): void {
    if (!this.finishing) this.bar.set(share)
  }

  /** While `loader` runs, its progress fills the bar from `from` to `to`. */
  follow(loader: Phaser.Loader.LoaderPlugin, from: number, to: number): void {
    this.stopFollowing?.()
    const onProgress = (progress: number) => this.reach(from + (to - from) * progress)
    loader.on(Phaser.Loader.Events.PROGRESS, onProgress)
    const stop = () => {
      loader.off(Phaser.Loader.Events.PROGRESS, onProgress)
      this.scene.events.off(Phaser.Scenes.Events.SHUTDOWN, stop)
      this.stopFollowing = undefined
    }
    // the loader outlives the scene's restarts: never leave it filling a bar that is gone
    this.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, stop)
    this.stopFollowing = stop
  }

  /** The load is done: the bar fills, and once the hen reaches its end she and the bar leave (the curtain lifts); then `then`. */
  finish(then: () => void, waitForHen = true): void {
    if (this.finishing) return
    this.stopFollowing?.()
    this.bar.set(1)
    this.finishing = true
    const leave = () => {
      this.bar.fadeOut(TIMING.loaderLeaveMs)
      this.hen.fadeOut(TIMING.loaderLeaveMs)
      this.liftCurtain()
      then()
    }
    if (waitForHen) this.hen.whenCaughtUp(leave)
    else leave()
  }

  private addCurtain(
    curtain: LoadingCurtain,
    depth: number,
  ): { solid: Phaser.GameObjects.Rectangle; dim: Phaser.GameObjects.Rectangle } {
    const { width, height } = this.scene.scale
    const solid = this.scene.add.rectangle(0, 0, width, height, curtain.colour, 1)
    const dim = this.scene.add.rectangle(0, 0, width, height, BLACK, curtain.dimAlpha)
    for (const layer of [solid, dim]) layer.setOrigin(0, 0).setScrollFactor(0).setDepth(depth)
    const resize = (size: Phaser.Structs.Size) => {
      if (solid.active) solid.setSize(size.width, size.height)
      if (dim.active) dim.setSize(size.width, size.height)
    }
    this.scene.scale.on(Phaser.Scale.Events.RESIZE, resize)
    dim.once(Phaser.GameObjects.Events.DESTROY, () => this.scene.scale.off(Phaser.Scale.Events.RESIZE, resize))
    return { solid, dim }
  }

  private liftCurtain(): void {
    const curtain = this.options.curtain
    if (!curtain || !this.curtain) return
    const layers = [this.curtain.solid, this.curtain.dim].filter((layer) => layer.active)
    this.scene.tweens.add({
      targets: layers,
      alpha: 0,
      delay: TIMING.loaderLeaveMs,
      duration: curtain.liftMs,
      onComplete: () => layers.forEach((layer) => layer.destroy()),
    })
  }
}

const BLACK = 0x000000
