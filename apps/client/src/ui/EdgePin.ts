import Phaser from 'phaser'
import { FARMER_PIN, UI_DEPTH } from '../constants/ui'
import { drawPaperDisc } from '../interaction/paperBubbleTexture'
import { DropShadow } from './hud/DropShadow'
import { ensurePinTailTexture } from './farmerPinTextures'
import { isOutside, pinSpot, snapAngle, type PinSpot, type ScreenBox } from './farmerPinPlacement'
import { pressFeel } from './kit/feel'

/** The screen's free band for a pin: from under the HUD at the top to over the Bolsa at the bottom (screen px). */
export type FreeBand = () => { top: number; bottom: number }

/**
 * A map-app pin on the screen's edge (Lucas, 2026-12-10): while what it stands for is off the screen, a paper disc with
 * a face rides the edge on the way to it, a paper tail on its rim pointing at it. A tap on it glides the view there, and
 * the pin shrinks away once it comes into view. The farmer's pin wears their head; the trail's home pin a house.
 */
export abstract class EdgePin {
  private readonly paper: Phaser.GameObjects.Image
  private readonly tail: Phaser.GameObjects.Image
  protected readonly face: Phaser.GameObjects.Image
  private readonly parts: Phaser.GameObjects.Image[]
  private readonly shadows: DropShadow[]
  private shown = false
  private readonly view: ScreenBox = { left: 0, top: 0, right: 0, bottom: 0 }
  protected readonly target: ScreenBox = { left: 0, top: 0, right: 0, bottom: 0 }
  private readonly free: ScreenBox = { left: 0, top: 0, right: 0, bottom: 0 }
  private readonly spot: PinSpot = { x: 0, y: 0, angle: 0 }

  constructor(
    protected readonly scene: Phaser.Scene,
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
    this.face = part(scene.add.image(0, 0, FARMER_PIN.discKey), 3)
    this.parts = [this.tail, this.paper, this.face]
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

  /** Where the pin rides the edge while shown, without its float: another pin on the same edge keeps clear of it. */
  get place(): Readonly<PinSpot> | undefined {
    return this.shown ? this.spot : undefined
  }

  /** Once a frame, after the camera moved: shows, moves or hides the pin (`away`: a show holds the view, no pin). */
  update(timeMs: number, away = false): void {
    const camera = this.scene.cameras.main
    this.setBox(this.view, 0, 0, this.scene.scale.width, this.scene.scale.height)
    this.readTarget(camera.worldView.x, camera.worldView.y)
    this.target.left *= camera.zoom
    this.target.top *= camera.zoom
    this.target.right *= camera.zoom
    this.target.bottom *= camera.zoom
    const outside = !away && isOutside(this.view, this.target)
    const isFresh = outside && !this.shown
    if (outside !== this.shown) {
      if (outside) this.springIn()
      else this.springOut()
    }
    if (this.shown) {
      this.follow(
        (this.target.left + this.target.right) / 2,
        (this.target.top + this.target.bottom) / 2,
        timeMs,
        isFresh,
      )
      this.syncFace()
    }
    for (const shadow of this.shadows) shadow.follow()
  }

  /** Writes into `target` where the pinned thing stands on the screen now (screen px, the camera's scroll given). */
  protected abstract readTarget(scrollX: number, scrollY: number): void

  /** Moves the pin off its true place on the edge of `free` to make room for another (`isFresh`: it only now came up). */
  protected makeRoom(_free: ScreenBox, _spot: PinSpot, _isFresh: boolean): void {}

  /** Keeps the face up to date while shown (the farmer's head changes with their clothes). */
  protected syncFace(): void {}

  protected setBox(box: ScreenBox, left: number, top: number, right: number, bottom: number): void {
    box.left = left
    box.top = top
    box.right = right
    box.bottom = bottom
  }

  private follow(targetX: number, targetY: number, timeMs: number, isFresh: boolean): void {
    const band = this.freeBand()
    const inset = FARMER_PIN.margin + FARMER_PIN.reach
    this.setBox(this.free, inset, band.top + inset, this.view.right - inset, band.bottom - inset)
    const spot = pinSpot(this.free, targetX, targetY, this.spot)
    this.makeRoom(this.free, spot, isFresh)
    // From where it stands now, so the tail points at the target all the same.
    spot.angle = Math.atan2(targetY - spot.y, targetX - spot.x)
    const float = Math.round(Math.sin((timeMs / FARMER_PIN.floatMs) * Math.PI * 2) * FARMER_PIN.floatPx)
    const x = spot.x
    const y = spot.y + float
    const scale = this.paper.scaleX
    const turn = snapAngle(spot.angle, FARMER_PIN.tailSteps)
    const rim = (FARMER_PIN.radius - FARMER_PIN.tailTuck) * scale
    this.paper.setPosition(x, y)
    this.face.setPosition(x, y)
    this.tail.setPosition(Math.round(x + Math.cos(turn) * rim), Math.round(y + Math.sin(turn) * rim)).setRotation(turn)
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
}
