import Phaser from 'phaser'
import { SOUND_LEVELS } from '../../constants/audio'
import { ICONS_KEY } from '../../constants/entry'
import { MENU_SCENE } from '../../constants/entryArt'
import { MENU, MENU_LAYER } from '../../constants/hud'
import { LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import { segmentSpans } from '../hud/hudMath'
import { iconFrame } from '../icons'
import { fillSegment } from '../kit/segments'
import { addScreenText } from '../paperSlice'
import { volumeLevelAt } from './volumeLevel'

/**
 * One volume of the menu: its icon, its word and a dark wood slot with a gold segment per level (like the energy bar).
 * A tap or a drag along the slot sets the level; the fill is repainted only on a change or a move.
 */
export class VolumeRow {
  private readonly icon: Phaser.GameObjects.Image
  private readonly word: Phaser.GameObjects.BitmapText
  private readonly track: Phaser.GameObjects.Image
  private readonly fill: Phaser.GameObjects.Graphics
  private level = SOUND_LEVELS
  private dragging = false

  constructor(
    private readonly scene: Phaser.Scene,
    iconId: string,
    label: string,
    private readonly onChange: (level: number) => void,
  ) {
    this.icon = scene.add
      .image(0, 0, ICONS_KEY, iconFrame(scene, iconId))
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + MENU_LAYER.content)
    this.word = addScreenText(scene, LABEL_FONT_KEY, label).setDepth(UI_DEPTH + MENU_LAYER.content)
    this.track = scene.add
      .image(0, 0, MENU_SCENE.volumeTrack)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + MENU_LAYER.slot)
    this.fill = scene.add
      .graphics()
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + MENU_LAYER.fill)
    // The slot is thin: it takes touches over the whole row's height.
    const reach = Math.round((MENU.volume.row - this.track.height) / 2)
    this.track
      .setInteractive(
        new Phaser.Geom.Rectangle(0, -reach, this.track.width, this.track.height + reach * 2),
        (area, x, y) => Phaser.Geom.Rectangle.Contains(area as Phaser.Geom.Rectangle, x, y),
      )
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, (pointer: Phaser.Input.Pointer) => this.press(pointer))
    const move = (pointer: Phaser.Input.Pointer) => this.dragging && this.touch(pointer, false)
    const release = () => (this.dragging = false)
    scene.input.on(Phaser.Input.Events.POINTER_MOVE, move)
    scene.input.on(Phaser.Input.Events.POINTER_UP, release)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.input.off(Phaser.Input.Events.POINTER_MOVE, move)
      scene.input.off(Phaser.Input.Events.POINTER_UP, release)
    })
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return gameObject === this.track
  }

  /** Shows a level without telling anyone (the menu opening on the saved settings). */
  setLevel(level: number): void {
    this.level = level
    this.draw()
  }

  setVisible(visible: boolean): void {
    for (const o of this.parts()) o.setVisible(visible)
    if (!visible) this.dragging = false
  }

  /** Lays the row out from its top left, at the sheet's fade (and faded further while all sound is off). */
  setTopLeft(left: number, top: number, alpha: number): void {
    const { row, icon, word, space } = MENU.volume
    const middle = top + Math.round(row / 2)
    this.icon.setPosition(left, middle - icon / 2)
    this.word.setPosition(left + icon + space, middle - Math.round(this.word.height / 2))
    this.track.setPosition(left + icon + space + word + space, middle - Math.round(this.track.height / 2))
    for (const o of this.parts()) o.setAlpha(alpha)
    this.draw()
  }

  private parts(): (Phaser.GameObjects.Components.AlphaSingle & Phaser.GameObjects.Components.Visible)[] {
    return [this.icon, this.word, this.track, this.fill]
  }

  private press(pointer: Phaser.Input.Pointer): void {
    this.dragging = true
    this.touch(pointer, true)
  }

  private touch(pointer: Phaser.Input.Pointer, isTap: boolean): void {
    const { left, width } = this.inner()
    const level = volumeLevelAt((pointer.x - left) / width, this.level, isTap)
    if (level === this.level) return
    this.level = level
    this.draw()
    this.onChange(level)
  }

  /** The fill's room inside the slot's rim. */
  private inner(): { left: number; top: number; width: number; height: number } {
    const { insetX, insetY } = MENU.volume
    return {
      left: this.track.x + insetX,
      top: this.track.y + insetY,
      width: this.track.width - insetX * 2,
      height: this.track.height - insetY * 2,
    }
  }

  private draw(): void {
    const { left, top, width, height } = this.inner()
    this.fill.clear()
    segmentSpans(width, SOUND_LEVELS, MENU.volume.gap).forEach((span, i) => {
      const tones = i < this.level ? MENU.fillTones : MENU.emptyTones
      fillSegment(this.fill, left + span.x, top, span.width, height, tones)
    })
  }
}
