import Phaser from 'phaser'
import { TAP_MAX_TRAVEL_ART_PX } from '../../constants/input'

/** How a window darkens what lies under it. */
export interface BackdropLook {
  colour: number
  /** At full strength; 0 only keeps the taps off the world. */
  alpha: number
  /** Its place in the draw order, UI_DEPTH included. */
  depth: number
}

/**
 * The dark sheet under a window, one for the whole game: it covers the screen whatever its size and always takes the
 * taps, so the world is never touched through a window. A tap counts only when the finger went down on it and stayed
 * there: a list dragged past its paper's edge lets go over the backdrop (#321).
 */
export class Backdrop {
  private readonly rect: Phaser.GameObjects.Rectangle
  /** 0 to 1 of the look's alpha. */
  private strength = 0
  private pressedAt: number | undefined

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly look: BackdropLook,
    onTap: (pointer: Phaser.Input.Pointer) => void,
  ) {
    const { width, height } = scene.scale
    this.rect = scene.add
      .rectangle(0, 0, width, height, look.colour, 0)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(look.depth)
      .setInteractive()
      .setVisible(false)
    this.hears(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, ({ downTime }: Phaser.Input.Pointer) => {
      this.pressedAt = downTime
    })
    this.hears(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, (pointer: Phaser.Input.Pointer) => {
      const isTap = this.pressedAt === pointer.downTime && pointer.getDistance() <= TAP_MAX_TRAVEL_ART_PX
      this.pressedAt = undefined
      if (isTap) onTap(pointer)
    })
    const fit = (size: Phaser.Structs.Size) => {
      this.rect.setSize(size.width, size.height)
      ;(this.rect.input?.hitArea as Phaser.Geom.Rectangle | undefined)?.setSize(size.width, size.height)
    }
    scene.scale.on(Phaser.Scale.Events.RESIZE, fit)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.scale.off(Phaser.Scale.Events.RESIZE, fit))
  }

  get isShown(): boolean {
    return this.rect.visible
  }

  /** What else a window reads off it (a wheel, a drag). */
  hears(event: string, listener: (...args: never[]) => void): this {
    this.rect.on(event, listener)
    return this
  }

  /** Shows it at a share of its strength. */
  show(strength = 1): void {
    this.scene.tweens.killTweensOf(this)
    this.rect.setVisible(true)
    this.setStrength(strength)
  }

  hide(): void {
    this.scene.tweens.killTweensOf(this)
    this.rect.setVisible(false)
  }

  fadeIn(ms: number): void {
    this.show(0)
    this.fadeTo(1, ms)
  }

  fadeOut(ms: number): void {
    if (!this.isShown) return
    this.scene.tweens.killTweensOf(this)
    this.fadeTo(0, ms, () => this.rect.setVisible(false))
  }

  private fadeTo(strength: number, ms: number, then?: () => void): void {
    this.scene.tweens.add({
      targets: this,
      strength,
      duration: ms,
      onUpdate: () => this.setStrength(this.strength),
      onComplete: then,
    })
  }

  /** By its fill, never its alpha: Phaser gives no taps to what stands at alpha 0. */
  private setStrength(strength: number): void {
    this.strength = strength
    this.rect.setFillStyle(this.look.colour, this.look.alpha * strength)
  }
}
