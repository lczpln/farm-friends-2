import Phaser from 'phaser'
import type { GameWindow } from './GameWindow'

/**
 * Phaser hears a new object only from the next frame on, and a window is made as it opens: without its own step at once (public,
 * but left out of its types) a quick tap on a slow phone would be lost.
 */
type HearingScene = Phaser.Scene & { readonly input: { preUpdate(): void } }

const byScene = new WeakMap<Phaser.Scene, Windows>()

/**
 * The windows of one scene, whoever made them: which are open, whose a tap is, what Esc closes, and that they follow the
 * screen's size. A new window joins by itself (`GameWindow`), so no map nor the HUD keeps a list of them.
 */
export class Windows {
  /** Those that opened at least once, the last one opened at the end. */
  private readonly inOrder: GameWindow[] = []
  private resized = false
  /** The finger now down went down with a window over everything: its lift is the window's, even once that closed. */
  private hasGesture = false

  static of(scene: Phaser.Scene): Windows {
    let windows = byScene.get(scene)
    if (!windows) {
      windows = new Windows(scene as HearingScene)
      byScene.set(scene, windows)
    }
    return windows
  }

  private constructor(private readonly scene: HearingScene) {
    const escape = () => this.closeTop()
    const resize = () => {
      this.resized = true
    }
    // As the frame ends, so what the windows hang from (the HUD) stands in its new place already.
    const frameEnds = () => {
      this.hasGesture &&= scene.input.manager.pointers.some((pointer) => pointer.isDown)
      if (!this.resized) return
      this.resized = false
      for (const window of this.inOrder) if (window.isOpen) window.fitScreen()
    }
    const pressed = () => {
      this.hasGesture = this.coversAll
    }
    scene.input.on(Phaser.Input.Events.POINTER_DOWN, pressed)
    scene.input.keyboard?.on('keydown-ESC', escape)
    scene.scale.on(Phaser.Scale.Events.RESIZE, resize)
    scene.events.on(Phaser.Scenes.Events.POST_UPDATE, frameEnds)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.input.off(Phaser.Input.Events.POINTER_DOWN, pressed)
      scene.input.keyboard?.off('keydown-ESC', escape)
      scene.scale.off(Phaser.Scale.Events.RESIZE, resize)
      scene.events.off(Phaser.Scenes.Events.POST_UPDATE, frameEnds)
      byScene.delete(scene)
    })
  }

  /** A window opened: it is the top one now. */
  opened(window: GameWindow): void {
    this.scene.input.preUpdate()
    const at = this.inOrder.indexOf(window)
    if (at >= 0) this.inOrder.splice(at, 1)
    this.inOrder.push(window)
  }

  get isAnyOpen(): boolean {
    return this.inOrder.some((window) => window.isOpen)
  }

  /** Whether a tap is a window's, given what lies under it (what was tapped may be gone by now): never the ground's. */
  takeTap(over: readonly Phaser.GameObjects.GameObject[]): boolean {
    if (this.hasGesture || this.coversAll) return true
    return this.inOrder.some((window) => over.some((object) => window.owns(object)))
  }

  private get coversAll(): boolean {
    return this.inOrder.some((window) => window.takesEveryTap)
  }

  /** Closes the window on top, if the player may; false when none is open. */
  closeTop(): boolean {
    const top = this.inOrder.filter((window) => window.isOpen).at(-1)
    if (top?.isClosable) top.close()
    return !!top
  }

  /** Something else takes the screen. */
  closeAll(): void {
    for (const window of [...this.inOrder].reverse()) if (window.isOpen && window.isClosable) window.close()
  }
}
