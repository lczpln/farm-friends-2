import type Phaser from 'phaser'
import { STRAW_EDGE } from '../constants/entry'
import { ENTRY_SCENE } from '../constants/entryArt'

/** Inside the dark wood slot of the bar's frame. */
const FILL_INSET = 2

/**
 * The loading bar: a dark wood slot (atelier `ui-barra`) filled from the left with straw (atelier `ui-barra-palha`).
 * The straw is shown in thin rows, each cut a little past or short of the progress, so its edge is ragged.
 */
export class LoadingBar {
  private readonly frame: Phaser.GameObjects.Image
  private readonly straw: Phaser.GameObjects.Image[]
  private fillWidth = 0

  /** Pinned to the screen (a world scene's camera may scroll behind it), at `depth`. */
  constructor(scene: Phaser.Scene, centreX: number, centreY: number, depth: number) {
    this.frame = scene.add
      .image(Math.round(centreX), Math.round(centreY), ENTRY_SCENE.loadingBarFrame)
      .setDepth(depth)
      .setScrollFactor(0)
    const rows = Math.ceil((this.frame.height - FILL_INSET * 2) / STRAW_EDGE.rowPx)
    this.straw = Array.from({ length: rows }, () =>
      scene.add
        .image(this.innerLeft(), this.top() + FILL_INSET, ENTRY_SCENE.loadingBarStraw)
        .setOrigin(0, 0)
        .setDepth(depth)
        .setScrollFactor(0),
    )
  }

  /** Never goes back: the hen on it only walks forward. */
  set(progress: number): void {
    const inner = this.innerWidth()
    const width = Math.max(this.fillWidth, Math.round(inner * Math.min(Math.max(progress, 0), 1)))
    this.fillWidth = width
    this.straw.forEach((row, index) => {
      const reach = width === 0 ? 0 : width + STRAW_EDGE.reach[index % STRAW_EDGE.reach.length]!
      row.setCrop(0, index * STRAW_EDGE.rowPx, Math.min(inner, reach), STRAW_EDGE.rowPx)
    })
  }

  /** Where the straw ends now, in canvas px. */
  fillEdgeX(): number {
    return this.innerLeft() + this.fillWidth
  }

  /** Where the straw starts and where it ends when full, in canvas px. */
  innerLeft(): number {
    return this.frame.x - Math.floor(this.frame.width / 2) + FILL_INSET
  }

  innerRight(): number {
    return this.innerLeft() + this.innerWidth()
  }

  /** The frame's bottom edge and width, in canvas px. */
  bottom(): number {
    return this.top() + this.frame.height
  }

  width(): number {
    return this.frame.width
  }

  centreX(): number {
    return this.frame.x
  }

  /** The frame's top edge, in canvas px. */
  top(): number {
    return this.frame.y - Math.floor(this.frame.height / 2)
  }

  /** Fades away, then is gone (the game has loaded). */
  fadeOut(durationMs: number): void {
    this.frame.scene.tweens.add({
      targets: [this.frame, ...this.straw],
      alpha: 0,
      duration: durationMs,
      onComplete: () => this.destroy(),
    })
  }

  destroy(): void {
    this.frame.destroy()
    for (const row of this.straw) row.destroy()
  }

  private innerWidth(): number {
    return this.frame.width - FILL_INSET * 2
  }
}
