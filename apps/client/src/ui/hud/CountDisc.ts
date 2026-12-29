import Phaser from 'phaser'
import { HUD_LAYER, WEATHER_LAYER } from '../../constants/hud'
import { COUNT_LIMIT_PIP, COUNT_DISC, COUNT_LIMIT_FEEL, COUNT_PIP, type CountLimit } from '../../constants/countDisc'
import { UI_DEPTH } from '../../constants/ui'
import { pulseFeel, shakeFeel } from '../kit/feel'
import { ensurePipTexture, Pip } from '../kit/Pip'
import { DropShadow } from './DropShadow'

/** The picture on a disc. */
export interface DiscFace {
  key: string
  frame?: string | number
}

/**
 * A count of the day on a small paper disc under the energy bar, a pip at its lower right with the number; no pip at
 * none. At a limit a mark takes the number's place and the picture fades. A tap opens the panel with the whole count.
 * The thief (#651, Lucas 2026-12-23) and a friend's good luck powder (#359) stand there side by side.
 */
export class CountDisc {
  private readonly hit = new Phaser.Geom.Rectangle(0, 0, COUNT_DISC.touch, COUNT_DISC.touch)
  private hasNeighbour = false
  private readonly disc: Phaser.GameObjects.Image
  private readonly shadow: DropShadow
  private readonly icon: Phaser.GameObjects.Image
  private readonly pip: Pip
  private readonly marks: readonly (readonly [CountLimit, Pip])[]
  private shake: Phaser.Tweens.Tween | undefined
  /** What the disc says: a limit or a count. */
  private said: CountLimit | number | undefined
  /** The first counts arrived. */
  private ready = false

  constructor(
    private readonly scene: Phaser.Scene,
    face: DiscFace,
    /** What may take the number's place. */
    limits: readonly CountLimit[],
    onTap: () => void,
  ) {
    ensurePipTexture(scene, COUNT_DISC)
    this.disc = scene.add.image(0, 0, COUNT_DISC.key).setScrollFactor(0)
    this.disc
      .setInteractive({
        hitArea: this.hit,
        // The top-left corner of the extra finger room belongs to the medal. The right edge belongs to the next disc.
        hitAreaCallback: (area: Phaser.Geom.Rectangle, x: number, y: number) =>
          x + y >= 0 && x < area.right && area.contains(x, y),
        useHandCursor: true,
      })
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, onTap)
    this.shadow = new DropShadow(scene, this.disc, HUD_LAYER.shadow)
    this.icon = scene.add.image(0, 0, face.key, face.frame).setScrollFactor(0)
    this.pip = new Pip(scene, COUNT_PIP, UI_DEPTH + HUD_LAYER.number, true)
    this.marks = limits.map((limit) => [limit, new Pip(scene, COUNT_LIMIT_PIP[limit], UI_DEPTH + HUD_LAYER.number)])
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

  /** The day's count, or the limit it reached; null hides the disc. The first one shows at once, later ones move. */
  set(says: CountLimit | number | null): void {
    const moving = this.ready
    this.ready = true
    const appears = says !== null && !this.disc.visible
    if ((says !== null) !== this.disc.visible) this.setVisible(says !== null)
    if (says === null) return
    if (says !== this.said) this.say(says, moving && !appears)
    this.said = says
    if (appears && moving) this.popIn()
  }

  /** A try past the limit: the disc shakes with its mark, so the eye finds why. */
  refuse(): void {
    if (!this.disc.visible) return
    this.shake?.complete()
    const parts = [this.disc, this.icon, ...this.pips().flatMap((pip) => pip.parts())]
    this.shake = shakeFeel(this.scene, parts, COUNT_LIMIT_FEEL.shake, () => (this.shake = undefined))
  }

  /** The disc springs in from nothing. */
  private popIn(): void {
    const { scale, ms } = COUNT_DISC.bounce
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

  private say(says: CountLimit | number, moving: boolean): void {
    const limit = typeof says === 'number' ? null : says
    for (const pip of this.pips()) pip.hide()
    if (typeof says === 'number') this.pip.show(says, moving)
    else this.marks.find(([mark]) => mark === says)?.[1].show(1, moving)
    this.placePip()
    if (!moving) {
      this.icon.setAlpha(limit ? COUNT_LIMIT_FEEL.iconAlpha : 1)
      return
    }
    pulseFeel(this.scene, [this.icon])
    this.scene.tweens.add({
      targets: this.icon,
      alpha: limit ? COUNT_LIMIT_FEEL.iconAlpha : 1,
      duration: COUNT_LIMIT_FEEL.fadeMs,
    })
  }

  private pips(): readonly Pip[] {
    return [this.pip, ...this.marks.map(([, pip]) => pip)]
  }

  private setVisible(visible: boolean): void {
    this.disc.setVisible(visible)
    this.shadow.setVisible(visible)
    this.icon.setVisible(visible)
    this.placePip()
  }

  /** Give the next disc its entire face. The count and the mark stay inside this one's tap target. */
  setNeighbour(present: boolean): void {
    if (this.hasNeighbour === present) return
    this.hasNeighbour = present
    this.hit.x = present ? COUNT_DISC.size + COUNT_DISC.gapBetween - COUNT_DISC.touch : 0
    this.placePip()
  }

  private placePip(): void {
    const { offsetX, offsetY } = this.hasNeighbour ? COUNT_PIP.besideDisc : COUNT_PIP
    for (const pip of this.pips()) pip.setPosition(this.icon.x + offsetX, this.icon.y + offsetY, 1, this.disc.visible)
  }
}
