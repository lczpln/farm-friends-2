import { dishOf, type CookingDish, type DishId, type EpochMs } from '@ff2/shared'
import type Phaser from 'phaser'
import type { GameAudio, LevelLoop } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { COOKING_FIRE, type FireLook } from '../constants/cooking'
import { DEPTH } from '../constants/depth'
import { ICONS_KEY } from '../constants/entry'
import { HUD_SCENE } from '../constants/entryArt'
import { GATE_STALL } from '../constants/gateStall'
import { iconFrame } from '../ui/icons'
import { prefersReducedMotion } from '../ui/kit/feel'
import { FramedProgressBar } from '../ui/kit/FramedProgressBar'
import { SignBalloon } from '../world/SignBalloon'
import { smallIcon } from '../world/smallIcon'

// The 32px stall cloud has a flat paper centre around its 12px coin. Keep its edge and tail intact.
const CLOUD = GATE_STALL.balloon

/** What shows of a dish on the fire: its stars are only seen in the Bolsa. */
export type DishOnFire = Omit<CookingDish<DishId>, 'quality'>

/** A dish cooking by itself: the flames and their light, the bar that fills, and the balloon with the dish once it is ready. */
export class CookingFire {
  private readonly bar: FramedProgressBar
  private readonly balloon: SignBalloon
  private readonly reduced = prefersReducedMotion()
  private meal?: Phaser.GameObjects.Image
  private shown?: DishId
  private putOut?: () => void
  private crackle?: LevelLoop

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly audio: GameAudio,
    private readonly image: Phaser.GameObjects.Image,
    private readonly look: FireLook,
    /** Throws the fire's light around; the returned call takes it away. */
    private readonly lightUp: (glow: FireLook['glow']) => () => void,
  ) {
    this.bar = new FramedProgressBar(scene, 0, 0, HUD_SCENE.progress, HUD_SCENE.progressFill)
      .setDepth(DEPTH.names + 1)
      .setVisible(false)
    this.balloon = new SignBalloon(scene, CLOUD.icon, this.reduced ? { ...CLOUD, bob: 0 } : CLOUD, () => ({
      x: Math.round(image.x),
      y: Math.round(this.signY('balloon', COOKING_FIRE.balloonAbove)),
    }))
  }

  /** Whether it can be cooked on: the yard's oven starts broken. */
  get works(): boolean {
    return this.image.active && this.image.name === this.look.idle
  }

  /** Whether a dish is on the fire now; one that burns no lenha never is. */
  get isBurning(): boolean {
    return this.putOut !== undefined
  }

  /** The middle of the balloon, in world px. */
  get balloonCentre(): { x: number; y: number } {
    return this.balloon.centre
  }

  /** Where the lenha or the food goes in, in world px. */
  place(spot: 'mouth' | 'food'): { x: number; y: number } {
    const { x, y } = this.look[spot]
    return { x: this.image.x + x, y: this.image.y + y }
  }

  /** Whether a world point is on the balloon of a dish that is ready. */
  isReadyAt(x: number, y: number): boolean {
    return this.works && this.balloon.isUp && this.balloon.isAt(x, y, CLOUD.tapPadPx)
  }

  /** Once a frame: the dish on it, none while it is out of sight. The balloon makes room for the bubbles of the piece. */
  update(dish: DishOnFire | undefined, now: EpochMs, { hidden = false, selected = false }): void {
    const cooking = dish && now < dish.readyAt ? dish : undefined
    this.sign(cooking ? undefined : dish?.product, selected, hidden)
    this.bar.setVisible(!!cooking)
    if (cooking) {
      const elapsed = Math.max(0, now - cooking.startedAt)
      this.bar
        .setPosition(this.image.x, this.signY('bar', COOKING_FIRE.barAbove))
        .setProgress(elapsed / (cooking.readyAt - cooking.startedAt))
      if (dishOf(cooking.product)!.lenha > 0) this.burn(elapsed)
      else this.goOut()
    } else this.goOut()
  }

  destroy(): void {
    this.goOut()
    this.bar.destroy()
    this.balloon.destroy()
  }

  /** The height of a sign, in world px: its own over the foot, or `above` the top of the picture. */
  private signY(sign: 'bar' | 'balloon', above: number): number {
    const { image, look } = this
    return image.y - (look.signs?.[sign] ?? image.displayHeight * image.originY + above)
  }

  private burn(elapsed: number): void {
    const { flames, glow } = this.look
    this.show(flames[this.reduced ? 0 : Math.floor(elapsed / COOKING_FIRE.flameMs) % flames.length]!)
    this.putOut ??= this.lightUp(glow)
    this.crackle ??= this.audio.levelLoop(SOUND.oven)
    const view = this.scene.cameras.main.worldView
    const distance = Math.hypot(this.image.x - view.centerX, this.image.y - view.centerY)
    this.crackle?.setLevel(Math.max(0, 1 - distance / COOKING_FIRE.heardTo) * COOKING_FIRE.crackle)
  }

  private goOut(): void {
    this.show(this.look.idle)
    this.putOut?.()
    this.crackle?.stop()
    this.putOut = this.crackle = undefined
  }

  private show(frame: string): void {
    if (this.works && this.image.frame.name !== frame) this.image.setFrame(frame)
  }

  private sign(product: DishId | undefined, selected: boolean, hidden: boolean): void {
    if (!product) {
      if (this.shown) this.balloon.lower(!hidden && !selected && !this.reduced)
      this.shown = undefined
      return
    }
    if (this.shown !== product) {
      this.putInBalloon(product)
      this.balloon.raise(!this.reduced)
      this.shown = product
    }
    this.balloon.setHidden(selected)
  }

  private putInBalloon(product: DishId): void {
    const { scene } = this
    const texture = smallIcon(scene, product, GATE_STALL.goodsShrink, 'prato:')
    if (this.meal) {
      this.meal.setTexture(texture)
      return
    }
    const frame = iconFrame(scene, CLOUD.icon)
    const { width, height } = scene.textures.getFrame(ICONS_KEY, frame)
    const { x, y, side } = COOKING_FIRE.emblem
    const ink = scene.textures.getPixel(x, y - side / 2 - 1, ICONS_KEY, frame)!.color
    const paper = scene.add.rectangle(x - width * CLOUD.tip.x, y - height * CLOUD.tip.y, side, side, ink)
    this.meal = scene.add.image(paper.x, paper.y, texture)
    this.balloon.addContents([paper, this.meal])
  }
}
