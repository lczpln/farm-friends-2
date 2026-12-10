import Phaser from 'phaser'
import { LOADING_HEN, TIMING } from '../constants/entry'
import { LoadingBar } from './LoadingBar'
import { LoadingHen } from './LoadingHen'

export interface LoadingScreenOptions {
  centreX: number
  centreY: number
  /** The bar's depth; the hen and her specks draw just over it. */
  depth: number
  /**
   * A full-screen curtain of this colour under the bar hides what the scene builds behind it; it lifts (the scene
   * fades in) while the bar and the hen leave. None on the title, whose picture shows from the start.
   */
  curtain?: { colour: number; liftMs: number }
}

/**
 * Every load in the game looks the same: the straw loading bar with the hen walking after the straw's edge and pecking
 * at it. The bar follows the real progress and never goes back; once done, the hen reaches the bar's end and the bar
 * and she leave together (she never stands on air).
 */
export class LoadingScreen {
  private readonly bar: LoadingBar
  private readonly hen: LoadingHen
  private readonly curtain: Phaser.GameObjects.Rectangle | undefined
  private stopFollowing: (() => void) | undefined
  private finishing = false

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly options: LoadingScreenOptions,
  ) {
    if (options.curtain) this.curtain = this.addCurtain(options.curtain.colour, options.depth - 1)
    this.bar = new LoadingBar(scene, options.centreX, options.centreY, options.depth)
    this.bar.set(0)
    const bar = this.bar
    this.hen = new LoadingHen(
      scene,
      { startX: bar.innerLeft(), footY: bar.top() + LOADING_HEN.footIntoBarPx, edgeX: () => bar.fillEdgeX() },
      options.depth + 1,
    )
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
  finish(then: () => void): void {
    if (this.finishing) return
    this.stopFollowing?.()
    this.bar.set(1)
    this.finishing = true
    this.hen.whenCaughtUp(() => {
      this.bar.fadeOut(TIMING.loaderLeaveMs)
      this.hen.fadeOut(TIMING.loaderLeaveMs)
      this.liftCurtain()
      then()
    })
  }

  private addCurtain(colour: number, depth: number): Phaser.GameObjects.Rectangle {
    const curtain = this.scene.add
      .rectangle(0, 0, this.scene.scale.width, this.scene.scale.height, colour, 1)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(depth)
    const resize = (size: Phaser.Structs.Size) => curtain.setSize(size.width, size.height)
    this.scene.scale.on(Phaser.Scale.Events.RESIZE, resize)
    curtain.once(Phaser.GameObjects.Events.DESTROY, () => this.scene.scale.off(Phaser.Scale.Events.RESIZE, resize))
    return curtain
  }

  private liftCurtain(): void {
    const curtain = this.curtain
    if (!curtain) return
    this.scene.tweens.add({
      targets: curtain,
      alpha: 0,
      duration: this.options.curtain?.liftMs,
      onComplete: () => curtain.destroy(),
    })
  }
}
