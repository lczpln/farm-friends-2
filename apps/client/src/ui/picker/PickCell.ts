import type { CharacterLook } from '@ff2/shared'
import Phaser from 'phaser'
import { PICK_CELL } from '../../constants/characterPicker'
import { listButton, type LiveButton } from '../liveButtons'
import { cellTexture, rimTexture } from './cellTexture'
import type { PickCellBox } from './pickLayout'
import type { WearPictures } from './WearPictures'

/**
 * One choice on the paper: its face (a colour, or paper with a picture on it) and the orange rim when chosen. Plain
 * images, so a scrolling grid can cut it at its window (`showPart`). It takes no input itself: see `pressable`.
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
  /** Where a scrolling grid last put the cell, and the part of it in the window. */
  private shown: { top: number; part: { top: number; height: number } | null } | undefined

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

  /**
   * Shows the character in `look` on the cell, its middle `focus` over the foot. The picture before stays until the new
   * one is drawn; a cell out of view asks again when it comes back.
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
        if (key) this.setPicture(key)
        else this.asked = undefined
      })
  }

  private setPicture(key: string): void {
    if (!this.picture.active) return
    this.pictured = true
    this.picture.setTexture(key)
    if (this.shown) this.showPart(this.shown.top, this.shown.part)
    else this.picture.setVisible(true)
  }

  /** In a scrolling grid: the cell's top now stands at `top` and only `part` of its height shows. */
  showPart(top: number, part: { top: number; height: number } | null): void {
    this.shown = { top, part }
    this.inView = part !== null
    const { rimWidth, edge } = PICK_CELL
    const cut = (image: Phaser.GameObjects.Image, offset: number, shown: boolean) => {
      if (!part || !shown) return void image.setVisible(false)
      image.y = top + offset
      // a whole cell keeps its rim's overhang; a cut one ends with the window
      const from = part.top === 0 ? 0 : Math.max(0, part.top - offset)
      const whole = part.top + part.height >= this.box.height
      const to = whole ? image.height : Math.min(image.height, part.top + part.height - offset)
      image.setVisible(to > from).setCrop(0, from, image.width, Math.max(0, to - from))
    }
    cut(this.rim, -rimWidth, this.isChosen)
    cut(this.face, 0, true)
    cut(this.picture, edge, this.pictured)
  }

  /** Answers a tap on its own (a tab, a colour, a still picture): press and release over it. */
  pressable(): this {
    let pressed = false
    this.face
      .setInteractive({ useHandCursor: true })
      .on(Phaser.Input.Events.POINTER_DOWN, () => (pressed = true))
      .on(Phaser.Input.Events.POINTER_OUT, () => (pressed = false))
      .on(Phaser.Input.Events.POINTER_UP, () => {
        if (pressed) this.press()
        pressed = false
      })
    return this
  }
}
