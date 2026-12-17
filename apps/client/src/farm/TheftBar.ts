import Phaser from 'phaser'
import { DEPTH } from '../constants/depth'
import { ICONS_KEY } from '../constants/entry'
import { BUBBLE_FEEL } from '../constants/interaction'
import { THEFT_BAR, THEFT_FEEL } from '../constants/theft'
import { iconFrame } from '../ui/icons'

/** Draw order: over the other players' names, under the bubbles (paper, so the night's tint stays off it). */
const BAR_DEPTH = DEPTH.names + 1

/**
 * The paper bar over a thief while they take from a plot (#191): an ink-rimmed paper strip whose gold fill grows over
 * THEFT_BAR.fillMs, the crop's icon at its left. Drawn in the world (`at` is its middle), so it stays put as the camera pans. The
 * bar is two halves, so a caught theft can snap it in two.
 */
export class TheftBar {
  private readonly root: Phaser.GameObjects.Container
  private readonly halves: [Phaser.GameObjects.Graphics, Phaser.GameObjects.Graphics]
  private readonly icon: Phaser.GameObjects.Image
  private readonly startedAt: number
  private ended = false

  constructor(
    private readonly scene: Phaser.Scene,
    at: { x: number; y: number },
    iconId: string,
  ) {
    this.startedAt = scene.time.now
    const left = scene.add.graphics()
    const right = scene.add.graphics()
    this.halves = [left, right]
    const iconX = -THEFT_BAR.width / 2 - THEFT_BAR.iconGap
    this.icon = scene.add
      .image(iconX, 0, ICONS_KEY, iconFrame(scene, iconId))
      .setOrigin(1, 0.5)
      .setScale(THEFT_BAR.iconScale)
    this.root = scene.add
      .container(Math.round(at.x), Math.round(at.y), [left, right, this.icon])
      .setDepth(BAR_DEPTH)
      .setScale(0.4)
      .setAlpha(0)
    scene.tweens.add({ targets: this.root, scale: 1, alpha: 1, duration: THEFT_FEEL.appearMs, ease: 'Back.easeOut' })
    this.draw(0)
  }

  /** The share filled now (0-1). */
  get share(): number {
    return Math.min(1, (this.scene.time.now - this.startedAt) / THEFT_BAR.fillMs)
  }

  /** Each frame while it fills. */
  update(): void {
    if (!this.ended) this.draw(this.share)
  }

  /** Where the crop's icon sits (world px): the loot starts there. */
  get iconPoint(): { x: number; y: number } {
    return { x: this.root.x + this.icon.x - this.icon.displayWidth / 2, y: this.root.y }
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
    this.snap()
    this.halves.forEach((half, index) => {
      const away = index === 0 ? -1 : 1
      this.scene.tweens.add({
        targets: half,
        angle: Phaser.Math.RadToDeg(THEFT_FEEL.breakTurn) * away,
        y: THEFT_FEEL.breakDrop,
        x: away * THEFT_BAR.rim * 2,
        alpha: 0,
        duration: THEFT_FEEL.breakMs,
        ease: 'Quad.easeIn',
      })
    })
    this.scene.tweens.add({
      targets: this.icon,
      alpha: 0,
      duration: THEFT_FEEL.breakMs,
      onComplete: () => this.root.destroy(),
    })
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
    const { width, height, colours } = THEFT_BAR
    const flash = this.scene.add.rectangle(0, 0, width, height, colours.paperLight)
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

  /**
   * Both halves, split at the bar's middle, each drawn about the middle so it tips from there: ink rim with cut
   * corners, paper with a light top row, a sunk track, and the gold fill up to `share`.
   */
  private draw(share: number): void {
    const { width, height, rim, paper, colours } = THEFT_BAR
    const x0 = -width / 2
    const y0 = -height / 2
    const trackX = x0 + rim + paper
    const trackY = y0 + rim + paper
    const trackW = width - 2 * (rim + paper)
    const trackH = height - 2 * (rim + paper)
    const filled = Math.round(trackW * share)
    const warn =
      share >= THEFT_BAR.warnFrom && share < 1 && Math.floor(this.scene.time.now / THEFT_BAR.warnBlinkMs) % 2 === 0
    const rimColour = warn ? colours.warn : colours.ink
    this.halves.forEach((g, index) => {
      g.clear()
      // Each half draws the whole bar clipped to its side, so the two meet without a seam.
      const from = index === 0 ? x0 : 0
      const to = index === 0 ? 0 : -x0
      const span = (a: number, b: number) => [Math.max(a, from), Math.min(b, to)] as const
      const rect = (colour: number, a: number, top: number, b: number, h: number) => {
        const [l, r] = span(a, b)
        if (r > l) g.fillStyle(colour).fillRect(l, top, r - l, h)
      }
      // Ink rim, its corners cut by one px.
      rect(rimColour, x0 + rim, y0, x0 + width - rim, height)
      rect(rimColour, x0, y0 + rim, x0 + width, height - 2 * rim)
      // Paper.
      rect(colours.paper, x0 + rim, y0 + rim, x0 + width - rim, height - 2 * rim)
      rect(colours.paperLight, x0 + rim, y0 + rim, x0 + width - rim, paper)
      // Track and fill.
      rect(colours.track, trackX, trackY, trackX + trackW, trackH)
      if (filled > 0) {
        rect(colours.fill, trackX, trackY, trackX + filled, trackH)
        rect(colours.fillLight, trackX, trackY, trackX + filled, rim)
        rect(colours.fillDark, trackX, trackY + trackH - rim, trackX + filled, rim)
      }
    })
  }
}
