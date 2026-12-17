import Phaser from 'phaser'
import { FARMER_HEAD_ABOVE_FOOT } from '../constants/character'
import { FARMER_PIN, UI_DEPTH } from '../constants/ui'
import { drawPaperDisc } from '../interaction/paperBubbleTexture'
import { DropShadow } from './hud/DropShadow'
import { ensurePinTailTexture } from './farmerPinTextures'
import { paintHeadPortrait, type HeadCut } from './headPortrait'
import { isOutside, pinSpot, snapAngle, type PinSpot, type ScreenBox } from './farmerPinPlacement'
import { pressFeel } from './kit/feel'

/** The screen's free band for the pin: from under the HUD at the top to over the Bolsa at the bottom (screen px). */
export type FreeBand = () => { top: number; bottom: number }

const PIN_CUT: HeadCut = {
  key: FARMER_PIN.portraitKey,
  frame: FARMER_PIN.portraitFrame,
  radius: FARMER_PIN.portraitRadius,
  focusBelowHead: FARMER_PIN.portraitFocusBelowHead,
  headAboveFoot: FARMER_HEAD_ABOVE_FOOT,
}

/**
 * The farmer's pin (Lucas, 2026-12-10): while a pan leaves the farmer off the screen, a paper bubble with their head
 * rides the screen's edge on the way to them, a paper tail on its rim pointing at them, like a map app's pin. A tap on it
 * glides the view back to the farmer, and the pin shrinks away as they come into view. Farm and village alike.
 */
export class FarmerPin {
  private readonly paper: Phaser.GameObjects.Image
  private readonly portrait: Phaser.GameObjects.Image
  private readonly tail: Phaser.GameObjects.Image
  private readonly parts: Phaser.GameObjects.Image[]
  private readonly shadows: DropShadow[]
  private shown = false
  private portraitKey = ''
  private readonly view: ScreenBox = { left: 0, top: 0, right: 0, bottom: 0 }
  private readonly body: ScreenBox = { left: 0, top: 0, right: 0, bottom: 0 }
  private readonly free: ScreenBox = { left: 0, top: 0, right: 0, bottom: 0 }
  private readonly spot: PinSpot = { x: 0, y: 0, angle: 0 }

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly farmer: Phaser.GameObjects.Sprite,
    private readonly freeBand: FreeBand,
    onTap: () => void,
  ) {
    const part = (image: Phaser.GameObjects.Image, layer: number) =>
      image
        .setScrollFactor(0)
        .setDepth(FARMER_PIN.depth + layer)
        .setVisible(false)
    ensurePinTailTexture(scene)
    drawPaperDisc(scene, FARMER_PIN.discKey, FARMER_PIN.radius, FARMER_PIN.line)
    this.paper = part(scene.add.image(0, 0, FARMER_PIN.discKey), 1)
    this.tail = part(scene.add.image(0, 0, FARMER_PIN.tailKey).setOrigin(0, 0.5), 2)
    // Hidden until the farmer's look is baked and the head painted from it.
    this.portrait = part(scene.add.image(0, 0, FARMER_PIN.discKey), 3).setAlpha(0)
    this.parts = [this.tail, this.paper, this.portrait]
    const shadowLayer = FARMER_PIN.depth - UI_DEPTH
    this.shadows = [new DropShadow(scene, this.paper, shadowLayer), new DropShadow(scene, this.tail, shadowLayer)]
    // The hit circle is centred on the disc's texture and reaches past its edge, so a thumb finds it easily.
    this.paper.setInteractive({
      hitArea: new Phaser.Geom.Circle(FARMER_PIN.radius, FARMER_PIN.radius, FARMER_PIN.hitRadius),
      hitAreaCallback: Phaser.Geom.Circle.Contains,
      useHandCursor: true,
    })
    this.paper.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => pressFeel(scene, this.parts))
    this.paper.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, onTap)
  }

  /** Whether a game object is the pin (a tap on it is not a tap on the ground, nor a drag to pan). */
  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return gameObject === this.paper
  }

  /** The pin's middle on the screen while shown (scripted checks). */
  centre(): { x: number; y: number } | undefined {
    return this.shown ? { x: this.paper.x, y: this.paper.y } : undefined
  }

  /** Once a frame, after the camera moved: shows, moves or hides the pin. */
  update(timeMs: number): void {
    const camera = this.scene.cameras.main
    const footX = this.farmer.x - camera.scrollX
    const footY = this.farmer.y - camera.scrollY
    this.setBox(this.view, 0, 0, this.scene.scale.width, this.scene.scale.height)
    this.setBox(
      this.body,
      footX - FARMER_PIN.bodyHalfWidth,
      footY - FARMER_HEAD_ABOVE_FOOT,
      footX + FARMER_PIN.bodyHalfWidth,
      footY,
    )
    const outside = isOutside(this.view, this.body)
    if (outside !== this.shown) {
      if (outside) this.springIn()
      else this.springOut()
    }
    if (this.shown) this.place(footX, footY - FARMER_HEAD_ABOVE_FOOT / 2, timeMs)
    for (const shadow of this.shadows) shadow.follow()
  }

  private place(farmerX: number, farmerY: number, timeMs: number): void {
    const band = this.freeBand()
    const inset = FARMER_PIN.margin + FARMER_PIN.reach
    this.setBox(this.free, inset, band.top + inset, this.view.right - inset, band.bottom - inset)
    const spot = pinSpot(this.free, farmerX, farmerY, this.spot)
    const float = Math.round(Math.sin((timeMs / FARMER_PIN.floatMs) * Math.PI * 2) * FARMER_PIN.floatPx)
    const x = spot.x
    const y = spot.y + float
    const scale = this.paper.scaleX
    const turn = snapAngle(spot.angle, FARMER_PIN.tailSteps)
    const rim = (FARMER_PIN.radius - FARMER_PIN.tailTuck) * scale
    this.paper.setPosition(x, y)
    this.portrait.setPosition(x, y)
    this.tail.setPosition(Math.round(x + Math.cos(turn) * rim), Math.round(y + Math.sin(turn) * rim)).setRotation(turn)
    this.syncPortrait()
  }

  /** The head is cut from the farmer's own baked look (it loads after the scene starts, and changes with clothes). */
  private syncPortrait(): void {
    const key = this.farmer.texture.key
    if (key === this.portraitKey || !this.scene.textures.get(key).has(FARMER_PIN.portraitFrame)) return
    this.portraitKey = key
    // A packed look's frames are trimmed: the foot sits in the untrimmed frame (`realWidth`), which the stamp keeps.
    const frame = this.scene.textures.getFrame(key, FARMER_PIN.portraitFrame)
    paintHeadPortrait(
      this.scene,
      PIN_CUT,
      key,
      this.farmer.originX * frame.realWidth,
      this.farmer.originY * frame.realHeight,
    )
    this.portrait.setTexture(FARMER_PIN.portraitKey).setAlpha(1)
  }

  private springIn(): void {
    this.shown = true
    this.scene.tweens.killTweensOf(this.parts)
    for (const part of this.parts) part.setVisible(true).setScale(FARMER_PIN.fromScale)
    this.scene.tweens.add({
      targets: this.parts,
      scale: 1,
      duration: FARMER_PIN.inMs,
      ease: FARMER_PIN.inEase,
      onComplete: () => this.breathe(),
    })
  }

  /** A slow breath while shown, so the eye catches the pin at the edge of sight. */
  private breathe(): void {
    this.scene.tweens.add({
      targets: this.parts,
      scale: FARMER_PIN.breathScale,
      duration: FARMER_PIN.breathMs / 2,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1,
    })
  }

  private springOut(): void {
    this.shown = false
    this.scene.tweens.killTweensOf(this.parts)
    this.scene.tweens.add({
      targets: this.parts,
      scale: FARMER_PIN.outScale,
      duration: FARMER_PIN.outMs,
      ease: 'Quad.easeIn',
      onComplete: () => {
        for (const part of this.parts) part.setVisible(false)
      },
    })
  }

  private setBox(box: ScreenBox, left: number, top: number, right: number, bottom: number): void {
    box.left = left
    box.top = top
    box.right = right
    box.bottom = bottom
  }
}
