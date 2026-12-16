import Phaser from 'phaser'
import { ICONS_KEY } from '../../constants/entry'
import { HUD_SCENE } from '../../constants/entryArt'
import { iconFrame } from '../icons'
import { pressFeel } from './feel'

/** A small round wood button with an icon on it (the sheets' X, a back arrow, accept and refuse), fixed to the screen. */
export class WoodButton {
  private readonly disc: Phaser.GameObjects.Image
  private readonly icon: Phaser.GameObjects.Image

  constructor(
    private readonly scene: Phaser.Scene,
    iconId: string,
    depth: number,
    onPress: () => void,
  ) {
    this.disc = scene.add.image(0, 0, HUD_SCENE.closeButton).setScrollFactor(0).setDepth(depth)
    this.icon = scene.add
      .image(0, 0, ICONS_KEY, iconFrame(scene, iconId))
      .setScrollFactor(0)
      .setDepth(depth + 1)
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

  setCentre(x: number, y: number, alpha = 1): void {
    this.disc.setPosition(Math.round(x), Math.round(y)).setAlpha(alpha)
    this.icon.setPosition(this.disc.x, this.disc.y).setAlpha(alpha)
  }

  setVisible(visible: boolean): void {
    this.disc.setVisible(visible)
    this.icon.setVisible(visible)
  }

  destroy(): void {
    this.disc.destroy()
    this.icon.destroy()
  }
}
