import Phaser from 'phaser'
import { LOADING_HEN, TIMING } from '../constants/entry'
import { LoadingBar } from './LoadingBar'
import { LoadingHen } from './LoadingHen'

export interface LoadingScreenOptions {
  centreX: number
  centreY: number
  /** The bar's depth; the hen and her specks draw just over it. */
  depth: number
  /** A curtain under the bar hides what the scene builds behind it. None on the title, whose picture shows from the start. */
  curtain?: LoadingCurtain
}

/**
 * The curtain: a picture tinted in a colour (the hour's), dimmed by black at `dimAlpha`, over black beyond the
 * picture. It lifts (the scene fades in) once the bar and the hen have left, over `liftMs`.
 */
export interface LoadingCurtain {
  picture: string
  tint: number
  dimAlpha: number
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
  private readonly curtain: Phaser.GameObjects.GameObject[] = []
  private stopFollowing: (() => void) | undefined
  private finishing = false

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly options: LoadingScreenOptions,
  ) {
    if (options.curtain) this.curtain = this.addCurtain(options.curtain, options.depth - 1)
    this.bar = new LoadingBar(scene, options.centreX, options.centreY, options.depth)
    this.bar.set(0)
    const bar = this.bar
    this.hen = new LoadingHen(
      scene,
      { startX: bar.innerLeft(), footY: bar.top() + LOADING_HEN.footIntoBarPx, edgeX: () => bar.fillEdgeX() },
      options.depth + 1,
    )
  }

  /** The bar's foot: its centre, bottom edge and width (canvas px), where a sign can hang. */
  barFoot(): { x: number; y: number; width: number } {
    return { x: this.bar.centreX(), y: this.bar.bottom(), width: this.bar.width() }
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

  private addCurtain(curtain: LoadingCurtain, depth: number): Phaser.GameObjects.GameObject[] {
    const { width, height } = this.scene.scale
    const black = this.scene.add.rectangle(0, 0, width, height, BLACK, 1)
    const picture = this.scene.add
      .image(Math.round(width / 2), 0, curtain.picture)
      .setOrigin(0.5, 0)
      .setTint(curtain.tint)
    const dim = this.scene.add.rectangle(0, 0, width, height, BLACK, curtain.dimAlpha)
    for (const rect of [black, dim]) rect.setOrigin(0, 0)
    const layers = [black, picture, dim]
    for (const layer of layers) layer.setScrollFactor(0).setDepth(depth)
    const resize = (size: Phaser.Structs.Size) => {
      black.setSize(size.width, size.height)
      dim.setSize(size.width, size.height)
      picture.setX(Math.round(size.width / 2))
    }
    this.scene.scale.on(Phaser.Scale.Events.RESIZE, resize)
    black.once(Phaser.GameObjects.Events.DESTROY, () => this.scene.scale.off(Phaser.Scale.Events.RESIZE, resize))
    return layers
  }

  private liftCurtain(): void {
    const curtain = this.options.curtain
    if (!curtain || this.curtain.length === 0) return
    const layers = this.curtain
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
