import Phaser from 'phaser'
import { HUD_LAYER, MEAL_RING, WEATHER_LAYER } from '../../constants/hud'
import {
  THEFT_DISC,
  THEFT_LIMIT,
  THEFT_LIMIT_FEEL,
  THEFT_LIMIT_PIP,
  THEFT_PIP,
  type TheftLimit,
} from '../../constants/theft'
import { THIEF_FACE } from '../../constants/thiefFace'
import { UI_DEPTH } from '../../constants/ui'
import { pulseFeel, shakeFeel } from '../kit/feel'
import { ensurePipTexture, Pip } from '../kit/Pip'
import { ensurePixelTexture } from '../kit/pixelTexture'
import { theftLimit, type TheftCounts } from '../theft/theftCounts'
import { DropShadow } from './DropShadow'

/**
 * The thief on a small paper disc under the energy bar (#651, Lucas 2026-12-23), a pip at its lower right counting what
 * was taken today: from the player's farm (at home and away), or by the player on the friend's farm they visit; no pip
 * at none. At a limit a padlock takes the count's place and the thief fades: red when the visitor can take nothing more
 * here, green when the player's own farm can lose nothing more today. A tap opens the panel with the limits.
 */
export class TheftTag {
  private readonly hit = new Phaser.Geom.Rectangle(0, 0, THEFT_DISC.touch, THEFT_DISC.touch)
  private mealBeside = false
  private readonly disc: Phaser.GameObjects.Image
  private readonly shadow: DropShadow
  private readonly icon: Phaser.GameObjects.Image
  private readonly pip: Pip
  private readonly locks: Readonly<Record<TheftLimit, Pip>>
  private shake: Phaser.Tweens.Tween | undefined
  /** What the disc says: a limit or a count. */
  private said: TheftLimit | number | undefined
  /** The first counts arrived. */
  private ready = false

  constructor(
    private readonly scene: Phaser.Scene,
    onTap: () => void,
  ) {
    ensurePipTexture(scene, THEFT_DISC)
    ensurePixelTexture(scene, THIEF_FACE)
    this.disc = scene.add.image(0, 0, THEFT_DISC.key).setScrollFactor(0)
    this.disc
      .setInteractive({
        hitArea: this.hit,
        // The top-left corner of the extra finger room belongs to the medal. The right edge belongs to the meal.
        hitAreaCallback: (area: Phaser.Geom.Rectangle, x: number, y: number) =>
          x + y >= 0 && x < area.right && area.contains(x, y),
        useHandCursor: true,
      })
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, onTap)
    this.shadow = new DropShadow(scene, this.disc, HUD_LAYER.shadow)
    this.icon = scene.add.image(0, 0, THIEF_FACE.key).setScrollFactor(0)
    this.pip = new Pip(scene, THEFT_PIP, UI_DEPTH + HUD_LAYER.number, true)
    const lock = (limit: TheftLimit) => new Pip(scene, THEFT_LIMIT_PIP[limit], UI_DEPTH + HUD_LAYER.number)
    this.locks = { blocked: lock(THEFT_LIMIT.blocked), safe: lock(THEFT_LIMIT.safe) }
    this.setRaised(false)
    this.setVisible(false)
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return gameObject === this.disc
  }

  /** The disc's middle: the panel's strap hangs from it. */
  get iconX(): number {
    return this.icon.x
  }

  /** Over the dim while its panel is open. */
  setRaised(raised: boolean): void {
    this.disc.setDepth(UI_DEPTH + (raised ? WEATHER_LAYER.clock : HUD_LAYER.base))
    this.shadow.setLayer(raised ? WEATHER_LAYER.clockShadow : HUD_LAYER.shadow)
    this.icon.setDepth(UI_DEPTH + (raised ? WEATHER_LAYER.clockIcon : HUD_LAYER.icon))
    for (const pip of this.pips()) pip.setDepth(UI_DEPTH + (raised ? WEATHER_LAYER.clockIcon : HUD_LAYER.number))
  }

  /** Places the disc by its top left corner. */
  setTopLeft(left: number, top: number): void {
    this.shake?.complete()
    this.disc.setPosition(Math.round(left + this.disc.width / 2), Math.round(top + this.disc.height / 2))
    this.shadow.follow()
    this.icon.setPosition(this.disc.x, this.disc.y)
    this.placePip()
  }

  /** The day's counts; null hides the disc. The first ones show at once, later ones move. */
  set(counts: TheftCounts | null): void {
    const moving = this.ready
    this.ready = true
    const appears = counts !== null && !this.disc.visible
    if ((counts !== null) !== this.disc.visible) this.setVisible(counts !== null)
    if (!counts) return
    const says = theftLimit(counts) ?? (counts.visiting ? counts.here : counts.suffered)
    if (says !== this.said) this.say(says, moving && !appears)
    this.said = says
    if (appears && moving) this.popIn()
  }

  /** A try past the limit: the disc shakes with its padlock, so the eye finds why. */
  refuse(): void {
    if (!this.disc.visible) return
    this.shake?.complete()
    const parts = [this.disc, this.icon, ...this.pips().flatMap((pip) => pip.parts())]
    this.shake = shakeFeel(this.scene, parts, THEFT_LIMIT_FEEL.shake, () => (this.shake = undefined))
  }

  /** The disc springs in from nothing: somebody just took from the farm while the player was away. */
  private popIn(): void {
    const { scale, ms } = THEFT_DISC.bounce
    const targets = [this.disc, this.icon]
    this.scene.tweens.killTweensOf(this.disc)
    this.scene.tweens.add({
      targets,
      scale: { from: 0, to: 1 },
      duration: ms,
      ease: 'Back.easeOut',
      easeParams: [scale],
      onUpdate: () => this.shadow.follow(),
      onComplete: () => this.shadow.follow(),
    })
  }

  private say(says: TheftLimit | number, moving: boolean): void {
    const limit = typeof says === 'number' ? null : says
    for (const pip of this.pips()) pip.hide()
    if (limit) this.locks[limit].show(1, moving)
    else this.pip.show(says as number, moving)
    this.placePip()
    if (!moving) {
      this.icon.setAlpha(limit ? THEFT_LIMIT_FEEL.iconAlpha : 1)
      return
    }
    pulseFeel(this.scene, [this.icon])
    this.scene.tweens.add({
      targets: this.icon,
      alpha: limit ? THEFT_LIMIT_FEEL.iconAlpha : 1,
      duration: THEFT_LIMIT_FEEL.fadeMs,
    })
  }

  private pips(): readonly Pip[] {
    return [this.pip, this.locks.blocked, this.locks.safe]
  }

  private setVisible(visible: boolean): void {
    this.disc.setVisible(visible)
    this.shadow.setVisible(visible)
    this.icon.setVisible(visible)
    this.placePip()
  }

  /** Give the next disc its entire face. The count and padlock stay inside the thief's tap target. */
  setMealBeside(present: boolean): void {
    if (this.mealBeside === present) return
    this.mealBeside = present
    this.hit.x = present ? THEFT_DISC.size + MEAL_RING.gapLeft - THEFT_DISC.touch : 0
    this.placePip()
  }

  private placePip(): void {
    const { offsetX, offsetY } = this.mealBeside ? THEFT_PIP.besideMeal : THEFT_PIP
    for (const pip of this.pips()) pip.setPosition(this.icon.x + offsetX, this.icon.y + offsetY, 1, this.disc.visible)
  }
}
