import Phaser from 'phaser'
import { ICONS_KEY } from '../../constants/entry'
import { HUD_SCENE } from '../../constants/entryArt'
import { FEEL, UI_DEPTH, WOOD_SHEET } from '../../constants/ui'
import { iconFrame } from '../icons'
import { GameWindow } from '../window/GameWindow'

/** Where a sheet comes from: it rises from a button below it (the Bolsa) or drops from one above it (the medal). */
export type SheetSide = 'below' | 'above'

/** The sheet's draw order (added to UI_DEPTH). */
export interface WoodSheetLayers {
  dim: number
  frame: number
  paper: number
  close: number
  closeIcon: number
}

export interface WoodSheetOptions {
  layers: WoodSheetLayers
  /** The wood frame's and the paper's first pictures (`setPictures` changes them). */
  frameKey: string
  paperKey: string
  /** The wood around the paper, in art px. */
  border: number
  from: SheetSide
  /** False for a sheet the player cannot dismiss (no X, the dim does not close it); default true. */
  closable?: boolean
  /** How dark the world under it gets (default WOOD_SHEET.dim.alpha). */
  dimAlpha?: number
  /** Lays the owner's own objects out at the motion's place and fade (the frame's top left). */
  layout(frameX: number, frameY: number, alpha: number): void
  /** It starts to go (the owner's sound), then it is gone (the owner hides what it drew on it). */
  onClose(): void
  onHidden(): void
}

/** Where a sheet's frame goes, asked again when the screen changes size. */
export type SheetPlace = () => { x: number; y: number }

/** The X on the close button. */
const CLOSE_ICON = 'fechar'

/**
 * A wood frame with paper inside over a dimmed world, with a round wood X on the frame's top right corner (critique
 * 04: wood is what is touched or frames, paper is what is read). It springs in from the button that opened it and
 * drops out when the dim, the X or `close` closes it. The owner draws its content on the paper (`layout`).
 */
export class WoodSheet extends GameWindow {
  readonly frame: Phaser.GameObjects.Image
  readonly paper: Phaser.GameObjects.Image
  private readonly closeButton: Phaser.GameObjects.Image
  private readonly closeIcon: Phaser.GameObjects.Image
  /** The motion: how far from its place the sheet is (towards the button it came from), and its fade. */
  private offset = 0
  /** Sideways, while one sheet slides in or out in another's place. */
  private offsetX = 0
  private alpha = 1
  /** The sheet's resting place: the frame's top left. */
  private place = { x: 0, y: 0 }
  private placeNow: SheetPlace = () => this.place

  constructor(
    scene: Phaser.Scene,
    private readonly options: WoodSheetOptions,
  ) {
    const { colour, alpha } = WOOD_SHEET.dim
    super(scene, { colour, alpha: options.dimAlpha ?? alpha, depth: UI_DEPTH + options.layers.dim })
    const { layers } = options
    const fixed = <T extends Phaser.GameObjects.Components.ScrollFactor>(o: T) => o.setScrollFactor(0)
    this.frame = fixed(scene.add.image(0, 0, options.frameKey))
      .setOrigin(0, 0)
      .setDepth(UI_DEPTH + layers.frame)
    this.paper = fixed(scene.add.image(0, 0, options.paperKey))
      .setOrigin(0, 0)
      .setDepth(UI_DEPTH + layers.paper)
    this.paper.setInteractive()
    this.closeButton = fixed(scene.add.image(0, 0, HUD_SCENE.closeButton)).setDepth(UI_DEPTH + layers.close)
    this.closeButton.setInteractive().on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.close())
    this.closeIcon = fixed(scene.add.image(0, 0, ICONS_KEY, iconFrame(scene, CLOSE_ICON))).setDepth(
      UI_DEPTH + layers.closeIcon,
    )
    this.setShown(false)
  }

  override get isClosable(): boolean {
    return this.options.closable ?? true
  }

  /** Open and done moving (scripted checks aim only at a still sheet). */
  get isSettled(): boolean {
    return this.isOpen && this.offset === 0 && this.offsetX === 0
  }

  /** Changes the frame and paper pictures (a sheet drawn for another row count). */
  setPictures(frameKey: string, paperKey: string): void {
    this.frame.setTexture(frameKey)
    this.paper.setTexture(paperKey)
    // The hit area was made at the first picture's size.
    ;(this.paper.input?.hitArea as Phaser.Geom.Rectangle | undefined)?.setSize(this.paper.width, this.paper.height)
  }

  /** Shows the sheet with the frame's top left at `place`; it springs in when it was closed. Returns whether it did. */
  show(place: SheetPlace): boolean {
    const opening = !this.isOpen
    this.comeUp(place)
    if (opening) this.springIn()
    else this.layout()
    return opening
  }

  /**
   * Shows the sheet sliding in sideways from `side` (-1 from the left, 1 from the right) as another sheet slides out:
   * the menu and the friends sheet trade places.
   */
  slideIn(place: SheetPlace, side: -1 | 1): void {
    this.comeUp(place)
    const { slide, slideMs } = WOOD_SHEET.motion
    this.offset = 0
    this.offsetX = slide * side
    this.alpha = FEEL.popStartAlpha
    this.layout()
    this.scene.tweens.killTweensOf(this)
    this.scene.tweens.add({
      targets: this,
      offsetX: 0,
      alpha: 1,
      duration: slideMs,
      ease: 'Back.easeOut',
      onUpdate: () => this.layout(),
      onComplete: () => this.layout(),
    })
  }

  /** Slides out sideways towards `side` and hides, quietly: another sheet is taking its place (no close sound). */
  slideOut(side: -1 | 1): void {
    if (!this.isOpen) return
    this.closed()
    this.scene.tweens.killTweensOf(this)
    const { slide, slideMs } = WOOD_SHEET.motion
    this.scene.tweens.add({
      targets: this,
      offsetX: slide * side,
      alpha: 0,
      duration: slideMs,
      ease: 'Quad.easeIn',
      onUpdate: () => this.layout(),
      onComplete: () => {
        this.offsetX = 0
        this.setShown(false)
        this.options.onHidden()
      },
    })
  }

  /** Drops out and hides; the owner hears it at once (its sound) and again once it is gone. */
  close(): void {
    if (!this.isOpen) return
    this.closed()
    this.scene.tweens.killTweensOf(this)
    const { closeMs, dropTo } = WOOD_SHEET.motion
    this.scene.tweens.add({
      targets: this,
      offset: dropTo * this.towardsButton,
      alpha: 0,
      duration: closeMs,
      ease: 'Quad.easeIn',
      onUpdate: () => this.layout(),
      onComplete: () => {
        this.setShown(false)
        this.options.onHidden()
      },
    })
    this.options.onClose()
  }

  /** At rest in its place on the new screen; one still coming in stops there. */
  fitScreen(): void {
    this.scene.tweens.killTweensOf(this)
    this.offset = 0
    this.offsetX = 0
    this.alpha = 1
    this.takePlace()
    this.layout()
  }

  /** Lays the sheet and the owner's content out again (after the owner changed what it shows). */
  layout(): void {
    const x = Math.round(this.place.x + this.offsetX)
    const y = Math.round(this.place.y + this.offset)
    const a = this.alpha
    const border = this.options.border
    if (this.backdrop?.isShown) this.backdrop.show(a)
    this.frame.setPosition(x, y).setAlpha(a)
    this.paper.setPosition(x + border, y + border).setAlpha(a)
    // A wide sheet can fill a small phone. Keep the whole X and its hit area inside the canvas.
    const right = this.scene.scale.width - Math.ceil(this.closeButton.width / 2)
    this.closeButton.setPosition(Math.min(right, x + this.frame.width - border), y + border).setAlpha(a)
    this.closeIcon.setPosition(this.closeButton.x, this.closeButton.y).setAlpha(a)
    this.options.layout(x, y, a)
  }

  /** +1 when the button that opened the sheet is below it, -1 when above. */
  private get towardsButton(): number {
    return this.options.from === 'below' ? 1 : -1
  }

  private comeUp(place: SheetPlace): void {
    this.placeNow = place
    this.takePlace()
    if (!this.isOpen) this.opened()
    this.setShown(true)
  }

  private takePlace(): void {
    const { x, y } = this.placeNow()
    this.place = { x: Math.round(x), y: Math.round(y) }
  }

  private springIn(): void {
    const { springFrom, openMs } = WOOD_SHEET.motion
    this.offsetX = 0
    this.offset = springFrom * this.towardsButton
    this.alpha = FEEL.popStartAlpha
    this.layout()
    this.scene.tweens.killTweensOf(this)
    this.scene.tweens.add({
      targets: this,
      offset: 0,
      alpha: 1,
      duration: openMs,
      ease: 'Back.easeOut',
      onUpdate: () => this.layout(),
      onComplete: () => this.layout(),
    })
  }

  private setShown(shown: boolean): void {
    if (shown) this.backdrop?.show()
    else this.backdrop?.hide()
    for (const o of [this.frame, this.paper]) o.setVisible(shown)
    for (const o of [this.closeButton, this.closeIcon]) o.setVisible(shown && this.isClosable)
  }
}
