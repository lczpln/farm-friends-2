import type Phaser from 'phaser'
import { Backdrop, type BackdropLook } from './Backdrop'
import { Windows } from './Windows'

/**
 * The base of every window of the game: menu, shop, letter, paper, question. A window only says what it draws and how
 * it moves; that it darkens the world, takes the taps, closes on a tap beside it or on Esc, and follows the
 * screen's size is one rule here and in `Windows`. It is made by `OnFirstOpen`, never with the map.
 */
export abstract class GameWindow {
  protected readonly backdrop: Backdrop | undefined
  private readonly windows: Windows
  private isUp = false

  /** `backdrop`: how dark the world gets, or nothing for a paper that leaves it as it is. */
  protected constructor(
    protected readonly scene: Phaser.Scene,
    backdrop?: BackdropLook,
  ) {
    this.windows = Windows.of(scene)
    if (backdrop) this.backdrop = new Backdrop(scene, backdrop, (pointer) => this.tappedBeside(pointer))
  }

  get isOpen(): boolean {
    return this.isUp
  }

  /** Closed and off the screen: until then its backdrop still takes the taps. */
  get isGone(): boolean {
    return !this.isUp && !this.backdrop?.isShown
  }

  /** False for one the player cannot dismiss. */
  get isClosable(): boolean {
    return true
  }

  /** Closes as the player asked: its X, a tap beside it, Esc, or something else taking its place. */
  abstract close(): void

  /** Whether a tapped object is this window's. Only one without a backdrop has to say: under a backdrop every tap is. */
  owns(_object: Phaser.GameObjects.GameObject): boolean {
    return false
  }

  /** The screen changed size while it is open: it takes its place again, at rest. */
  abstract fitScreen(): void

  /** Whether every tap is the window's now, whatever it lands on. */
  get takesEveryTap(): boolean {
    return this.backdrop?.isShown ?? false
  }

  protected tappedBeside(_pointer: Phaser.Input.Pointer): void {
    if (this.isClosable) this.close()
  }

  /** It is on the screen from now on, over the others. */
  protected opened(): void {
    this.isUp = true
    this.windows.opened(this)
  }

  /** It starts to go. */
  protected closed(): void {
    this.isUp = false
  }
}
