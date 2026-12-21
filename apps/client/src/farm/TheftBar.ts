import Phaser from 'phaser'
import { DEPTH } from '../constants/depth'
import { BUBBLE_FEEL } from '../constants/interaction'
import { THEFT_BAR, THEFT_FEEL } from '../constants/theft'
import { HUD_SCENE } from '../constants/entryArt'
import { FramedProgressBar } from '../ui/kit/FramedProgressBar'

/** Draw order: over the other players' names, under the bubbles. */
const BAR_DEPTH = DEPTH.names + 1

/** Framed progress over the action. */
export class TheftBar {
  /** Stable footprint at full scale, even while the frame is springing in. */
  readonly bounds: Phaser.Geom.Rectangle
  private readonly root: Phaser.GameObjects.Container
  private readonly bar: FramedProgressBar
  private readonly startedAt: number
  private ended = false

  constructor(
    private readonly scene: Phaser.Scene,
    above: { x: number; y: number },
  ) {
    this.startedAt = scene.time.now
    this.bar = new FramedProgressBar(scene, 0, 0, HUD_SCENE.progress, HUD_SCENE.progressFill).tintFill(
      THEFT_BAR.colours.fillTop,
      THEFT_BAR.colours.fillBottom,
    )
    const { width, height } = this.bar
    const x = Math.round(above.x)
    const y = Math.round(above.y - THEFT_BAR.gap - height / 2)
    this.bounds = new Phaser.Geom.Rectangle(x - width / 2, y - height / 2, width, height)
    Phaser.Geom.Rectangle.Inflate(this.bounds, THEFT_BAR.gap, THEFT_BAR.gap)
    this.root = scene.add.container(x, y, [this.bar]).setDepth(BAR_DEPTH).setScale(0.4).setAlpha(0)
    scene.tweens.add({ targets: this.root, scale: 1, alpha: 1, duration: THEFT_FEEL.appearMs, ease: 'Back.easeOut' })
    this.draw(0)
  }

  get visible(): boolean {
    return this.root.active
  }

  /** The share filled now (0-1). */
  get share(): number {
    return Math.min(1, (this.scene.time.now - this.startedAt) / THEFT_BAR.fillMs)
  }

  /** Each frame while it fills. */
  update(): void {
    if (!this.ended) this.draw(this.share)
  }

  /** Full: it swells a little and fades. */
  finish(): void {
    this.end()
    this.draw(1)
    this.scene.tweens.add({
      targets: this.root,
      scale: THEFT_FEEL.doneScale,
      alpha: 0,
      duration: THEFT_FEEL.doneMs,
      ease: 'Quad.easeOut',
      onComplete: () => this.root.destroy(),
    })
  }

  /** Caught: a paper flash and specks snap out of its middle, the halves tip away and drop. */
  break(): void {
    this.end()
    const { width, height, track } = this.bar
    this.bar.setVisible(false)
    for (const away of [-1, 1]) {
      const half = this.scene.add
        .image(0, 0, track.texture.key)
        .setTint(THEFT_BAR.colours.frame)
        .setCrop(away < 0 ? 0 : width / 2, 0, width / 2, height)
      this.root.add(half)
      this.scene.tweens.add({
        targets: half,
        angle: Phaser.Math.RadToDeg(THEFT_FEEL.breakTurn) * away,
        y: THEFT_FEEL.breakDrop,
        x: away * THEFT_BAR.splitGap,
        alpha: 0,
        duration: THEFT_FEEL.breakMs,
        ease: 'Quad.easeIn',
        onComplete: away > 0 ? () => this.root.destroy() : undefined,
      })
    }
    this.snap()
  }

  /** Stopped (the thief walked off or left): it fades. */
  fade(): void {
    this.end()
    this.scene.tweens.add({
      targets: this.root,
      alpha: 0,
      duration: THEFT_FEEL.fadeMs,
      onComplete: () => this.root.destroy(),
    })
  }

  destroy(): void {
    this.end()
    this.root.destroy()
  }

  /** The snap's flash (two frames of light paper over the bar) and its paper specks. */
  private snap(): void {
    const { width, height } = this.bar
    const flash = this.scene.add.rectangle(0, 0, width, height, THEFT_BAR.colours.flash)
    this.root.add(flash)
    this.scene.tweens.add({ targets: flash, alpha: 0, duration: THEFT_FEEL.flashMs, onComplete: () => flash.destroy() })
    for (let i = 0; i < THEFT_FEEL.specks; i++) {
      const size = THEFT_FEEL.speckSize
      const tone = BUBBLE_FEEL.speckColours[i % BUBBLE_FEEL.speckColours.length]
      const speck = this.scene.add.rectangle(0, 0, size, size, tone)
      this.root.add(speck)
      // Spread over the upper half circle and a little below, so they burst out of the break and fall.
      const angle = Math.PI + (Math.PI * (i + 0.5)) / THEFT_FEEL.specks
      this.scene.tweens.add({
        targets: speck,
        x: Math.cos(angle) * THEFT_FEEL.speckReach,
        y: Math.sin(angle) * THEFT_FEEL.speckReach + THEFT_FEEL.speckReach / 2,
        alpha: 0,
        duration: THEFT_FEEL.speckMs,
        ease: 'Quad.easeOut',
        onComplete: () => speck.destroy(),
      })
    }
  }

  private end(): void {
    this.ended = true
    this.scene.tweens.killTweensOf(this.root)
    this.root.setScale(1).setAlpha(1)
  }

  private draw(share: number): void {
    const warn =
      share >= THEFT_BAR.warnFrom && share < 1 && Math.floor(this.scene.time.now / THEFT_BAR.warnBlinkMs) % 2 === 0
    this.bar.track.setTint(warn ? THEFT_BAR.colours.warn : THEFT_BAR.colours.frame)
    this.bar.setProgress(share)
  }
}
