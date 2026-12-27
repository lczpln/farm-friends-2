import Phaser from 'phaser'
import { HUD_SCENE } from '../../constants/entryArt'
import { MENU_LAYER } from '../../constants/hud'
import { UI_DEPTH } from '../../constants/ui'
import type { IconPicture } from '../icons'
import { pressFeel } from '../kit/feel'

/** A switch of the menu's sound page on a wood disc (the medal's): one picture when on, one when off. */
export class SoundButton {
  private readonly disc: Phaser.GameObjects.Image
  private readonly icon: Phaser.GameObjects.Image

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly pictures: { on: IconPicture; off: IconPicture },
    onPress: () => void,
  ) {
    this.disc = scene.add
      .image(0, 0, HUD_SCENE.medal)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + MENU_LAYER.slot)
    this.icon = scene.add
      .image(0, 0, pictures.off.key, pictures.off.frame)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + MENU_LAYER.content)
    this.disc
      .setInteractive()
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => pressFeel(this.scene, [this.disc, this.icon]))
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, onPress)
  }

  get size(): number {
    return this.disc.width
  }

  centre(): { x: number; y: number } {
    return { x: this.disc.x, y: this.disc.y }
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return gameObject === this.disc
  }

  show(on: boolean): void {
    const { key, frame } = on ? this.pictures.on : this.pictures.off
    this.icon.setTexture(key, frame)
  }

  setVisible(visible: boolean): void {
    this.disc.setVisible(visible)
    this.icon.setVisible(visible)
  }

  /** Lays the disc out from its top left; it presses from its middle. */
  setTopLeft(left: number, top: number, alpha: number): void {
    // Origin at the middle for the press, placed by its top left.
    this.disc.setOrigin(0.5, 0.5).setPosition(left + this.disc.width / 2, top + this.disc.height / 2)
    this.icon.setPosition(this.disc.x, this.disc.y)
    this.disc.setAlpha(alpha)
    this.icon.setAlpha(alpha)
  }
}
