import Phaser from 'phaser'
import { PLACE_LABEL_MARGIN } from '../constants/worldFeel'

/**
 * Place names on the map: shifted in so none is ever cut at the screen's edge, hidden while a player's name would
 * cover one, and never on top of each other: the label nearer the camera (lower on the map) wins (critic, 2026-12-07).
 */
export class PlaceLabels {
  private readonly labels: Phaser.GameObjects.BitmapText[]
  private readonly homes: number[]
  private readonly shown: Phaser.Geom.Rectangle[] = []

  constructor(
    private readonly camera: Phaser.Cameras.Scene2D.Camera,
    labels: readonly Phaser.GameObjects.BitmapText[],
  ) {
    this.labels = [...labels].sort((a, b) => b.y - a.y)
    this.homes = this.labels.map((label) => label.x)
  }

  update(nameBounds: readonly Phaser.Geom.Rectangle[]): void {
    const view = this.camera.worldView
    this.shown.length = 0
    this.labels.forEach((label, i) => {
      const half = label.width / 2
      const lowest = view.left + half + PLACE_LABEL_MARGIN
      const highest = view.right - half - PLACE_LABEL_MARGIN
      const x = lowest <= highest ? Phaser.Math.Clamp(this.homes[i]!, lowest, highest) : this.homes[i]!
      label.setX(Math.round(x))
      const box = label.getBounds()
      const covered = [...nameBounds, ...this.shown].some((other) => Phaser.Geom.Rectangle.Overlaps(other, box))
      label.setVisible(!covered)
      if (!covered) this.shown.push(box)
    })
  }
}
