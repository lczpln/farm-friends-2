import type Phaser from 'phaser'
import { FOOT_SHADOW_KEY } from '../../constants/assets'
import { DEPTH } from '../../constants/depth'
import { INTERIOR_FADE_IN_MS, INTERIOR_FADE_OUT_MS, ROOM_LAYER } from '../../constants/interiors'
import { ROOM_DEPTH } from './InteriorParts'

/** The dark around a room is this much wider than the view, so no edge shows as it moves. */
const PANEL_MARGIN_PX = 2

/** What lies behind a room and over it: the dark round its walls, the farmer's shadow, and the veil of a change of place. */
export class RoomBackdrop {
  readonly foot: Phaser.GameObjects.Image
  private readonly dark: Phaser.GameObjects.Rectangle
  private readonly veil: Phaser.GameObjects.Rectangle

  constructor(private readonly scene: Phaser.Scene) {
    this.dark = scene.add.rectangle(0, 0, 1, 1, 0x302322).setScrollFactor(0).setDepth(ROOM_DEPTH).setVisible(false)
    this.veil = scene.add
      .rectangle(0, 0, 1, 1, 0)
      .setScrollFactor(0)
      .setDepth(DEPTH.debugOverlay + 1)
      .setAlpha(0)
    this.foot = scene.add
      .image(0, 0, FOOT_SHADOW_KEY)
      .setAlpha(0.4)
      .setDepth(ROOM_DEPTH + ROOM_LAYER.footShadow)
      .setVisible(false)
  }

  show(isInside: boolean): void {
    this.dark.setVisible(isInside)
    this.foot.setVisible(isInside)
  }

  /** Both panels cover the view, whatever its size now. */
  cover({ width, height }: Phaser.Cameras.Scene2D.Camera): void {
    const [w, h] = [width + PANEL_MARGIN_PX, height + PANEL_MARGIN_PX]
    for (const panel of [this.dark, this.veil])
      if (panel.width !== w || panel.height !== h) panel.setPosition(width / 2, height / 2).setSize(w, h)
  }

  /** The view goes dark, `change` puts another place on show, and it opens again on it. */
  throughDark(delay: number, change: () => void, opened: () => void): void {
    const veil = (alpha: number, duration: number, delay: number, onComplete: () => void) =>
      this.scene.tweens.add({ targets: this.veil, alpha, duration, delay, onComplete })
    veil(1, INTERIOR_FADE_OUT_MS, delay, () => {
      change()
      veil(0, INTERIOR_FADE_IN_MS, 0, opened)
    })
  }
}
