import Phaser from 'phaser'
import { HUD_SHADOW } from '../../constants/hud'
import { UI_DEPTH } from '../../constants/ui'

/**
 * A 1 px dark copy of a HUD frame's silhouette, down and right of it (the light comes from the upper left), so the
 * frame keeps its edge over browns of the same tone (critique 04 r1). Call `follow` after moving, scaling, turning or
 * retexturing the frame.
 */
export class DropShadow {
  private readonly shadow: Phaser.GameObjects.Image

  constructor(
    scene: Phaser.Scene,
    private readonly source: Phaser.GameObjects.Image,
    layer: number,
  ) {
    this.shadow = scene.add
      .image(0, 0, source.texture.key, source.frame.name)
      .setOrigin(source.originX, source.originY)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + layer)
      .setTintMode(Phaser.TintModes.FILL)
      .setTint(HUD_SHADOW.colour)
      .setAlpha(HUD_SHADOW.alpha)
  }

  follow(): void {
    // The frame may have swapped its picture (the tool chip turns short for tools without water): copy it too.
    if (this.shadow.texture !== this.source.texture || this.shadow.frame !== this.source.frame) {
      this.shadow.setTexture(this.source.texture.key, this.source.frame.name)
    }
    this.shadow
      .setPosition(this.source.x + HUD_SHADOW.offset, this.source.y + HUD_SHADOW.offset)
      .setScale(this.source.scaleX, this.source.scaleY)
      .setRotation(this.source.rotation)
      .setVisible(this.source.visible)
  }

  /** Moves the shadow to another HUD layer (under its frame there). */
  setLayer(layer: number): void {
    this.shadow.setDepth(UI_DEPTH + layer)
  }

  setVisible(visible: boolean): void {
    this.shadow.setVisible(visible)
  }
}
