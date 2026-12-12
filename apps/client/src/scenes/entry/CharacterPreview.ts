import { FACINGS, type CharacterLook, type Facing } from '@ff2/shared'
import Phaser from 'phaser'
import { CHARACTER_CYCLE, PORTRAIT_SHEET_SUFFIX } from '../../constants/character'
import { EFFECT } from '../../constants/effects'
import { ENTRY_DEPTH, PREVIEW_FEEL } from '../../constants/entry'
import { Paperdoll } from '../../entities/Paperdoll'
import { addStripAnimation } from '../../entities/asepriteSheet'

/**
 * The farmer standing on the character screen, drawn at twice the farm's size (its `-retrato` sheets: it breathes and
 * blinks, on the same pixel grid as the panel): it turns (arrows, or a finger dragged across it), and every change of
 * look lands with a little hop and a puff of dust at its feet.
 */
export class CharacterPreview {
  private readonly doll: Paperdoll
  private readonly dust: Phaser.GameObjects.Sprite | undefined
  private dragFromX: number | undefined

  constructor(
    private readonly scene: Phaser.Scene,
    look: CharacterLook,
    private facingNow: Facing,
    private readonly footX: number,
    private readonly footY: number,
    private readonly baseScale: number,
  ) {
    this.doll = new Paperdoll(scene, look, [CHARACTER_CYCLE.portrait], {
      bodySheetSuffix: PORTRAIT_SHEET_SUFFIX,
    })
    this.doll.sprite.setPosition(footX, footY).setScale(baseScale).setDepth(ENTRY_DEPTH.characters)
    this.doll.play(CHARACTER_CYCLE.portrait, facingNow)
    this.dust = this.addDust()
    this.listenForDrag()
  }

  get facing(): Facing {
    return this.facingNow
  }

  /** The farmer's picture on screen (scripted checks, and the turn controls' place). */
  bounds(): Phaser.Geom.Rectangle {
    return this.doll.sprite.getBounds()
  }

  setLook(look: CharacterLook): void {
    this.doll.setLook(look)
    this.hop()
  }

  turn(step: number): void {
    const index = FACINGS.indexOf(this.facingNow)
    this.facingNow = FACINGS[(index + step + FACINGS.length) % FACINGS.length] ?? FACINGS[0]
    this.doll.play(CHARACTER_CYCLE.portrait, this.facingNow)
  }

  /** Squash, rise stretched, land squashed and settle, with dust as the feet touch down. */
  hop(): void {
    const sprite = this.doll.sprite
    const scale = this.baseScale
    const at = (look: { scaleX: number; scaleY: number }) => ({
      scaleX: scale * look.scaleX,
      scaleY: scale * look.scaleY,
    })
    this.scene.tweens.killTweensOf(sprite)
    sprite.setPosition(this.footX, this.footY).setScale(scale)
    this.scene.tweens.chain({
      targets: sprite,
      tweens: [
        { ...at(PREVIEW_FEEL.crouch), duration: PREVIEW_FEEL.crouch.ms, ease: 'Quad.easeOut' },
        {
          ...at(PREVIEW_FEEL.rise),
          y: this.footY - PREVIEW_FEEL.hopPx,
          duration: PREVIEW_FEEL.rise.ms,
          ease: 'Quad.easeOut',
        },
        { scaleX: scale, scaleY: scale, y: this.footY, duration: PREVIEW_FEEL.fallMs, ease: 'Quad.easeIn' },
        {
          ...at(PREVIEW_FEEL.land),
          duration: PREVIEW_FEEL.land.ms,
          ease: 'Quad.easeOut',
          onStart: () => this.puff(),
        },
        { scaleX: scale, scaleY: scale, duration: PREVIEW_FEEL.settleMs, ease: 'Back.easeOut' },
      ],
    })
  }

  private puff(): void {
    this.dust?.setVisible(true).play({ key: EFFECT.dust.key, repeat: 0 })
  }

  private addDust(): Phaser.GameObjects.Sprite | undefined {
    if (!addStripAnimation(this.scene, EFFECT.dust.key)) return undefined
    const dust = this.scene.add
      .sprite(this.footX, this.footY, EFFECT.dust.key)
      .setOrigin(EFFECT.dust.origin[0], EFFECT.dust.origin[1])
      .setDepth(ENTRY_DEPTH.characters + 1)
      .setVisible(false)
    dust.on(Phaser.Animations.Events.ANIMATION_COMPLETE, () => dust.setVisible(false))
    return dust
  }

  /** A finger dragged sideways across the farmer turns it, one facing per `dragStepPx`. */
  private listenForDrag(): void {
    // A fixed area over the farmer: the doll's own texture changes with every look.
    const area = this.scene.add
      .zone(this.footX, this.footY, PREVIEW_FEEL.dragArea.width, PREVIEW_FEEL.dragArea.height)
      .setOrigin(0.5, 1)
      .setInteractive({ useHandCursor: true })
    area.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => (this.dragFromX = pointer.x))
    const move = (pointer: Phaser.Input.Pointer) => {
      if (this.dragFromX === undefined || !pointer.isDown) return
      const steps = Math.trunc((this.dragFromX - pointer.x) / PREVIEW_FEEL.dragStepPx)
      if (steps === 0) return
      this.turn(steps)
      this.dragFromX -= steps * PREVIEW_FEEL.dragStepPx
    }
    const release = () => (this.dragFromX = undefined)
    this.scene.input.on(Phaser.Input.Events.POINTER_MOVE, move)
    this.scene.input.on(Phaser.Input.Events.POINTER_UP, release)
    this.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scene.input.off(Phaser.Input.Events.POINTER_MOVE, move)
      this.scene.input.off(Phaser.Input.Events.POINTER_UP, release)
    })
  }
}
