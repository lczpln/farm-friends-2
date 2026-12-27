import Phaser from 'phaser'
import { HUD_LAYER } from '../../constants/hud'
import { MIC_MUTED, MIC_OPEN } from '../../constants/micPictures'
import { UI_DEPTH } from '../../constants/ui'
import { MIC_BUTTON } from '../../constants/voice'
import { prefersReducedMotion, pressFeel, pulseFeel } from '../kit/feel'
import { ensurePipTexture } from '../kit/Pip'
import { ensurePixelTexture } from '../kit/pixelTexture'
import { DropShadow } from './DropShadow'

/** Off: voice is off, nobody is heard either. Waiting: the browser is asking the player for the microphone. */
export type MicLook = 'off' | 'muted' | 'waiting' | 'open'

/**
 * The voice chat's microphone over the Bolsa button (#662): a crossed mic on dull
 * paper while voice is off and on light paper when only muted, an open one on lime.
 */
export class MicButton {
  private readonly disc: Phaser.GameObjects.Image
  private readonly shadow: DropShadow
  private readonly icon: Phaser.GameObjects.Image
  private look: MicLook = 'off'

  constructor(
    private readonly scene: Phaser.Scene,
    /** The Bolsa button this one stands over. */
    private readonly bag: () => { x: number; top: number },
    onTap: () => void,
  ) {
    ensurePipTexture(scene, MIC_BUTTON.off)
    ensurePipTexture(scene, MIC_BUTTON.muted)
    ensurePipTexture(scene, MIC_BUTTON.open)
    ensurePixelTexture(scene, MIC_MUTED)
    ensurePixelTexture(scene, MIC_OPEN)
    this.disc = scene.add
      .image(0, 0, MIC_BUTTON.off.key)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + HUD_LAYER.base)
    this.shadow = new DropShadow(scene, this.disc, HUD_LAYER.shadow)
    this.icon = scene.add
      .image(0, 0, MIC_MUTED.key)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + HUD_LAYER.icon)
    const pad = (MIC_BUTTON.touch - this.disc.width) / 2
    this.disc
      .setInteractive({
        hitArea: new Phaser.Geom.Rectangle(-pad, -pad, MIC_BUTTON.touch, MIC_BUTTON.touch),
        hitAreaCallback: Phaser.Geom.Rectangle.Contains,
        useHandCursor: true,
      })
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => pressFeel(scene, [this.disc, this.icon]))
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, onTap)
    this.layout()
    const relayout = () => this.layout()
    scene.scale.on(Phaser.Scale.Events.RESIZE, relayout)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.scale.off(Phaser.Scale.Events.RESIZE, relayout))
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return gameObject === this.disc
  }

  /** The button's top edge on the screen: what rides the screen's edge stays above it. */
  get top(): number {
    return this.disc.y - this.disc.height / 2
  }

  /** The button's left edge on the screen: what opens beside it stops short of it. */
  get left(): number {
    return this.disc.x - this.disc.width / 2
  }

  /** The button's middle on the screen (scripted checks tap it). */
  get centre(): { x: number; y: number } {
    return { x: this.disc.x, y: this.disc.y }
  }

  show(look: MicLook): void {
    if (look === this.look) return
    this.look = look
    const open = look === 'open'
    this.disc.setTexture(MIC_BUTTON[look === 'waiting' ? 'muted' : look].key)
    this.icon.setTexture(open ? MIC_OPEN.key : MIC_MUTED.key).setAlpha(look === 'waiting' ? MIC_BUTTON.waitingAlpha : 1)
    this.shadow.follow()
    if (look !== 'waiting' && !prefersReducedMotion()) pulseFeel(this.scene, [this.disc, this.icon])
  }

  private layout(): void {
    const { x, top } = this.bag()
    this.disc.setPosition(x, Math.round(top - MIC_BUTTON.gapAboveBag - this.disc.height / 2))
    this.icon.setPosition(this.disc.x, this.disc.y)
    this.shadow.follow()
  }
}
