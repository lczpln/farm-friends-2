import type { CharacterLook } from '@ff2/shared'
import Phaser from 'phaser'
import { PICK_CELL } from '../../constants/characterPicker'
import { iconPicture, type IconPicture } from '../icons'
import { listButton, type LiveButton } from '../liveButtons'
import { cellTexture, rimTexture } from './cellTexture'
import { visiblePart, type PickCellBox } from './pickLayout'
import type { WearPictures } from './WearPictures'

/** The part of the screen a scrolling grid shows through. */
export interface ScrollView {
  top: number
  height: number
}

/**
 * One choice on the paper: its face (a colour, or paper with a picture on it) and the orange rim when chosen. Plain
 * images, so a scrolling grid can cut it at its window (`showIn`). It takes no input itself: see `pressable`.
 */
export class PickCell implements LiveButton {
  private readonly rim: Phaser.GameObjects.Image
  private readonly face: Phaser.GameObjects.Image
  private readonly picture: Phaser.GameObjects.Image
  private isChosen = false
  private inView = true
  /** The look last asked for, and whether any picture has come. */
  private asked: string | undefined
  private pictured = false
  /** Where a scrolling grid last put the cell, and its window. */
  private shown: { top: number; view: ScrollView } | undefined

  constructor(
    scene: Phaser.Scene,
    readonly box: PickCellBox,
    readonly label: string,
    colour: number,
    readonly press: () => void,
  ) {
    const { rimWidth, edge } = PICK_CELL
    const image = (offset: number, key: string) => scene.add.image(box.x + offset, box.y + offset, key).setOrigin(0, 0)
    this.rim = image(-rimWidth, rimTexture(scene, box.width, box.height)).setVisible(false)
    this.face = image(0, cellTexture(scene, box.width, box.height, colour))
    this.picture = image(edge, this.face.texture.key).setVisible(false)
    this.face.once(Phaser.GameObjects.Events.DESTROY, listButton(this))
  }

  get live(): boolean {
    return this.face.active && this.inView
  }

  bounds(): Phaser.Geom.Rectangle {
    return this.face.getBounds()
  }

  setChosen(chosen: boolean): this {
    this.isChosen = chosen
    this.rim.setVisible(chosen && this.inView)
    return this
  }

  /** Shows or hides a cell that stands on its own (outside a scrolling grid); a hidden one takes no taps. */
  setShown(shown: boolean): this {
    this.inView = shown
    this.face.setVisible(shown)
    this.picture.setVisible(shown && this.pictured)
    return this.setChosen(this.isChosen)
  }

  /**
   * Shows the character in `look` on the cell, `focus` over the foot in the middle. The picture before stays until the
   * new one is drawn; a cell out of view asks again when it comes back.
   */
  showLook(pictures: WearPictures, look: CharacterLook, focus: number): void {
    const asked = JSON.stringify(look)
    if (this.asked === asked) return
    this.asked = asked
    const { edge } = PICK_CELL
    const cut = { width: this.box.width - 2 * edge, height: this.box.height - 2 * edge, focus }
    void pictures
      .pictureOf(look, cut, () => this.live && this.asked === asked)
      .then((key) => {
        if (this.asked !== asked) return
        if (key) this.setPicture({ key })
        else this.asked = undefined
      })
  }

  /** Shows an atelier icon in the middle of the cell. */
  showIcon(iconId: string): void {
    if (this.asked === iconId) return
    this.asked = iconId
    this.setPicture(iconPicture(this.face.scene, iconId))
  }

  private setPicture({ key, frame }: IconPicture): void {
    if (!this.picture.active) return
    this.pictured = true
    this.picture.setTexture(key, frame)
    this.picture.setPosition(this.box.x + this.inset('width'), this.box.y + this.inset('height'))
    if (this.shown) this.showIn(this.shown.top, this.shown.view)
    else this.picture.setVisible(true)
  }

  /** How far inside the cell the picture starts, to stand in its middle. */
  private inset(side: 'width' | 'height'): number {
    return Math.round((this.box[side] - this.picture[side]) / 2)
  }

  /** In a scrolling grid: the cell's top now stands at `top`, and only what is inside the window shows. */
  showIn(top: number, view: ScrollView): void {
    this.shown = { top, view }
    const { rimWidth } = PICK_CELL
    this.inView = visiblePart({ y: top, height: this.box.height }, view) !== null
    const cut = (image: Phaser.GameObjects.Image, offset: number, shows: boolean) => {
      const part = shows ? visiblePart({ y: top + offset, height: image.height }, view) : null
      image.setVisible(part !== null)
      if (part) image.setY(top + offset).setCrop(0, part.top, image.width, part.height)
    }
    cut(this.rim, -rimWidth, this.isChosen && this.inView)
    cut(this.face, 0, true)
    cut(this.picture, this.inset('height'), this.pictured)
  }

  /** Answers a tap on its own (a tab, a colour, a still picture): press and release over it, or `reach` px around it. */
  pressable(reach = { x: 0, y: 0 }): this {
    const { width, height } = this.box
    const area = new Phaser.Geom.Rectangle(-reach.x, -reach.y, width + 2 * reach.x, height + 2 * reach.y)
    let pressed = false
    this.face
      .setInteractive({ hitArea: area, hitAreaCallback: Phaser.Geom.Rectangle.Contains, useHandCursor: true })
      .on(Phaser.Input.Events.POINTER_DOWN, () => (pressed = true))
      .on(Phaser.Input.Events.POINTER_OUT, () => (pressed = false))
      .on(Phaser.Input.Events.POINTER_UP, () => {
        if (pressed) this.press()
        pressed = false
      })
    return this
  }
}
