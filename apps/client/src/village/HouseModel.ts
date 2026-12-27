import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { HOUSE_MODEL_FEEL, HOUSE_MODEL_LOOK } from '../constants/carpentry'
import { EFFECT } from '../constants/effects'
import { HOUSE_MODEL_ART, HOUSE_MODEL_SCENE } from '../constants/entryArt'
import { BAG_LAYER, UI_DEPTH } from '../constants/ui'
import { addStripAnimation } from '../entities/asepriteSheet'
import type { SheetStage } from '../ui/bag/SheetStage'
import { prefersReducedMotion } from '../ui/kit/feel'

/**
 * Tio Cedinho's little model of the farmhouse on the carpentry's paper (#201). As its tab opens, the room that comes
 * next falls into its dashed place on the board; one that is built is simply there.
 */
export class HouseModel implements SheetStage {
  private readonly board: Phaser.GameObjects.Image
  private readonly kitchen: Phaser.GameObjects.Image
  private readonly dust: readonly Phaser.GameObjects.Sprite[]
  private at = { x: 0, y: 0, alpha: 0 }
  /** How high the kitchen is over its place and how far the board gives under it, as the motion has them now. */
  private readonly pose = { height: 0, give: 0 }
  private motion?: Phaser.Tweens.TweenChain

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly audio: GameAudio,
    private readonly hasKitchen: () => boolean,
  ) {
    this.board = this.addPart('bedroom', BAG_LAYER.slot)
    // Over the heading: it comes from above it.
    this.kitchen = this.addPart('kitchen', BAG_LAYER.badge)
    const { key, origin } = EFFECT.dust
    const hasDust = addStripAnimation(scene, key) !== undefined
    this.dust = (hasDust ? HOUSE_MODEL_LOOK.dustAt : []).map(() =>
      scene.add
        .sprite(0, 0, key)
        .setOrigin(...origin)
        .setScrollFactor(0)
        .setDepth(UI_DEPTH + BAG_LAYER.badge)
        .setVisible(false),
    )
  }

  get target(): { x: number; y: number } {
    const { x, y } = HOUSE_MODEL_LOOK.target
    return { x: this.at.x + x, y: this.at.y + y }
  }

  place(x: number, y: number, alpha: number): void {
    this.at = { x: Math.round(x), y: Math.round(y), alpha }
    this.draw()
  }

  enter(): void {
    this.setShown(true)
    if (!this.hasKitchen() && !prefersReducedMotion()) this.dropIn()
    this.draw()
  }

  leave(): void {
    this.motion?.stop()
    Object.assign(this.pose, { height: 0, give: 0 })
    this.setShown(false)
    for (const puff of this.dust) puff.setVisible(false).stop()
  }

  private addPart(room: keyof typeof HOUSE_MODEL_SCENE, layer: number): Phaser.GameObjects.Image {
    const { w, h, origin } = HOUSE_MODEL_ART[room]
    return this.scene.add
      .image(0, 0, HOUSE_MODEL_SCENE[room])
      .setOrigin(origin.x / w, origin.y / h)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + layer)
      .setVisible(false)
  }

  private setShown(shown: boolean): void {
    this.board.setVisible(shown)
    this.kitchen.setVisible(shown)
  }

  private draw(): void {
    const { x, y, alpha } = this.at
    const { from, fadePx } = HOUSE_MODEL_FEEL
    const height = Math.round(this.pose.height)
    const base = y + Math.round(this.pose.give)
    this.board.setPosition(x, base).setAlpha(alpha)
    this.kitchen.setPosition(x, base - height).setAlpha(alpha * Math.min(1, (from - height) / fadePx))
  }

  /** Something paid for the kitchen landed in it: the board gives under it, as under the kitchen itself. */
  knock(): void {
    if (this.motion?.isPlaying() || prefersReducedMotion()) return
    this.move([this.givingWay()])
  }

  /** It falls, the board gives under it, it hops once and stays. */
  private dropIn(): void {
    const { waitMs: delay, from, dropMs, hop, hopMs } = HOUSE_MODEL_FEEL
    this.pose.height = from
    this.move([
      { height: 0, delay, duration: dropMs, ease: 'Quad.easeIn', onComplete: () => this.land() },
      this.givingWay(),
      { height: hop, duration: hopMs, yoyo: true, ease: 'Quad.easeOut', onComplete: () => this.settle() },
    ])
  }

  private givingWay(): Omit<Phaser.Types.Tweens.TweenBuilderConfig, 'targets'> {
    const { give, giveMs: duration } = HOUSE_MODEL_FEEL
    return { give, duration, yoyo: true, ease: 'Quad.easeOut' }
  }

  private move(steps: readonly Omit<Phaser.Types.Tweens.TweenBuilderConfig, 'targets'>[]): void {
    const onUpdate = () => this.draw()
    this.motion = this.scene.tweens.chain({
      targets: this.pose,
      tweens: steps.map((step) => ({ ...step, onUpdate })),
    })
  }

  private land(): void {
    this.draw()
    this.audio.play(SOUND.pieceLand)
    const { x: outX, y: outY, ms: duration } = HOUSE_MODEL_FEEL.dust
    this.dust.forEach((puff, i) => {
      const { x, y, side } = HOUSE_MODEL_LOOK.dustAt[i]!
      const from = { x: this.at.x + x, y: this.at.y + y }
      puff.setPosition(from.x, from.y).setVisible(true).play({ key: EFFECT.dust.key, hideOnComplete: true })
      this.scene.tweens.add({
        targets: puff,
        x: from.x + side * outX,
        y: from.y + outY,
        duration,
        ease: 'Quad.easeOut',
      })
    })
  }

  private settle(): void {
    this.draw()
    const { semitones, gain } = HOUSE_MODEL_FEEL.secondKnock
    this.audio.play(SOUND.pieceLand, semitones, gain)
  }
}
