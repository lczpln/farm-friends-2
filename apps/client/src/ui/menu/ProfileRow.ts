import type Phaser from 'phaser'
import { ICONS_KEY } from '../../constants/entry'
import { HUD_SCENE } from '../../constants/entryArt'
import { FRIEND_COUNT_PIP, FRIENDS_ICON, FRIENDS_TEXT } from '../../constants/friends'
import { MENU, MENU_LAYER } from '../../constants/hud'
import { LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import { iconFrame } from '../icons'
import { pressFeel } from '../kit/feel'
import { Pip } from '../kit/Pip'
import { addScreenText } from '../paperSlice'

/** One full-width profile link. Only Amigos has a pending request count. */
export class ProfileRow {
  private readonly hit: Phaser.GameObjects.Zone
  private readonly disc: Phaser.GameObjects.Image
  private readonly icon: Phaser.GameObjects.Image
  private readonly word: Phaser.GameObjects.BitmapText
  private readonly count?: Pip
  private visible = false
  /** Where the count sits (the row's right end), from the last layout. */
  private countAt = { x: 0, y: 0, alpha: 1 }

  constructor(
    private readonly scene: Phaser.Scene,
    onPress: () => void,
    iconId: string = FRIENDS_ICON.friends,
    label: string = FRIENDS_TEXT.menuRow,
  ) {
    this.disc = scene.add
      .image(0, 0, HUD_SCENE.medal)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + MENU_LAYER.slot)
    this.icon = scene.add
      .image(0, 0, ICONS_KEY, iconFrame(scene, iconId))
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + MENU_LAYER.content)
    this.word = addScreenText(scene, LABEL_FONT_KEY, label).setDepth(UI_DEPTH + MENU_LAYER.content)
    if (iconId === FRIENDS_ICON.friends)
      this.count = new Pip(scene, FRIEND_COUNT_PIP, UI_DEPTH + MENU_LAYER.close, true)
    this.hit = scene.add
      .zone(0, 0, 1, 1)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + MENU_LAYER.content)
      .setInteractive()
    this.hit
      .on('pointerdown', () => pressFeel(this.scene, [this.disc, this.icon]))
      .on('pointerup', (p: Phaser.Input.Pointer) => {
        if (p.getDistance() < 10) onPress()
      })
  }

  get size(): number {
    return this.disc.width
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return gameObject === this.hit
  }

  centre(): { x: number; y: number } {
    return { x: this.disc.x, y: this.disc.y }
  }

  /** Requests waiting for an answer: the red count (none hides it). */
  setCount(waiting: number): void {
    this.count?.show(waiting)
    this.placeCount()
  }

  setVisible(visible: boolean): void {
    this.visible = visible
    for (const part of [this.hit, this.disc, this.icon, this.word]) part.setVisible(visible)
    this.placeCount()
  }

  /** Lays the row out from its top left and its right edge (the count sits at the right), at the sheet's fade. */
  setTopLeft(left: number, top: number, right: number, alpha: number): void {
    this.disc.setPosition(left + this.disc.width / 2, top + this.disc.height / 2).setAlpha(alpha)
    this.hit.setPosition((left + right) / 2, this.disc.y).setSize(right - left, this.size, true)
    this.icon.setPosition(this.disc.x, this.disc.y).setAlpha(alpha)
    this.word
      .setPosition(left + this.disc.width + MENU.sound.iconGap, Math.round(this.disc.y - this.word.height / 2))
      .setAlpha(alpha)
    this.countAt = { x: right - FRIEND_COUNT_PIP.size / 2, y: this.disc.y, alpha }
    this.placeCount()
  }

  private placeCount(): void {
    this.count?.setPosition(this.countAt.x, this.countAt.y, this.countAt.alpha, this.visible)
  }
}
