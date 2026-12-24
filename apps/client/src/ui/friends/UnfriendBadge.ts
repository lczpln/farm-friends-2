import Phaser from 'phaser'
import { ICONS_KEY } from '../../constants/entry'
import { FRIENDS_ICON, FRIENDS_SHEET, UNFRIEND_BADGE } from '../../constants/friends'
import { iconFrame } from '../icons'
import { Pip } from '../kit/Pip'

/** Ends a friendship from its line: the friends icon with a white trash can on a red disc (Lucas 2026-12-23). */
export class UnfriendBadge {
  private readonly icon: Phaser.GameObjects.Image
  private readonly trash: Pip

  constructor(scene: Phaser.Scene, depth: number, onTap: () => void) {
    const { left, right } = UNFRIEND_BADGE.touch
    this.icon = scene.add
      .image(0, 0, ICONS_KEY, iconFrame(scene, FRIENDS_ICON.friends))
      .setScrollFactor(0)
      .setDepth(depth)
    const { width, height } = this.icon
    const touchHeight = FRIENDS_SHEET.friendLine
    this.icon
      .setInteractive({
        hitArea: new Phaser.Geom.Rectangle(-left, (height - touchHeight) / 2, left + width + right, touchHeight),
        hitAreaCallback: Phaser.Geom.Rectangle.Contains,
        useHandCursor: true,
      })
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, onTap)
    this.trash = new Pip(scene, UNFRIEND_BADGE.pip, depth + 1)
    this.trash.show(1, false)
  }

  /** From the icon's left to the disc's right. */
  get width(): number {
    return Math.ceil(this.icon.width / 2 + UNFRIEND_BADGE.pip.offsetX + UNFRIEND_BADGE.pip.size / 2)
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return gameObject === this.icon
  }

  centre(): { x: number; y: number } {
    return { x: this.icon.x, y: this.icon.y }
  }

  /** Lays the badge out from its left edge, the icon and its disc centred together on `middle`. */
  place(left: number, middle: number, alpha: number, shown: boolean): void {
    const { offsetX, offsetY, size } = UNFRIEND_BADGE.pip
    const x = Math.round(left + this.icon.width / 2)
    const y = Math.round(middle - Math.max(0, offsetY + size / 2 - this.icon.height / 2) / 2)
    this.icon.setPosition(x, y).setVisible(shown).setAlpha(alpha)
    this.trash.setPosition(x + offsetX, y + offsetY, alpha, shown)
  }

  destroy(): void {
    this.icon.destroy()
    this.trash.destroy()
  }
}
