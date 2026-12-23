import Phaser from 'phaser'
import { ICONS_KEY } from '../../constants/entry'
import { HUD_SCENE } from '../../constants/entryArt'
import { FEEL, UI_DEPTH, WOOD_SHEET } from '../../constants/ui'
import { iconFrame } from '../icons'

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

/** The X on the close button. */
const CLOSE_ICON = 'fechar'

/**
 * A wood frame with paper inside over a dimmed world, with a round wood X on the frame's top right corner (critique
 * 04: wood is what is touched or frames, paper is what is read). It springs in from the button that opened it and
 * drops out when the dim, the X or `hide` closes it. The owner draws its content on the paper (`layout`).
 */
export class WoodSheet {
  readonly frame: Phaser.GameObjects.Image
  readonly paper: Phaser.GameObjects.Image
  private readonly dim: Phaser.GameObjects.Rectangle
  private readonly close: Phaser.GameObjects.Image
  private readonly closeIcon: Phaser.GameObjects.Image
  private open = false
  /** The motion: how far from its place the sheet is (towards the button it came from), and its fade. */
  private offset = 0
  /** Sideways, while one sheet slides in or out in another's place. */
  private offsetX = 0
  private alpha = 1
  /** The sheet's resting place: the frame's top left. */
  private place = { x: 0, y: 0 }

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly options: WoodSheetOptions,
  ) {
    const { layers } = options
    const fixed = <T extends Phaser.GameObjects.Components.ScrollFactor>(o: T) => o.setScrollFactor(0)
    this.dim = fixed(scene.add.rectangle(0, 0, 1, 1, WOOD_SHEET.dim.colour, options.dimAlpha ?? WOOD_SHEET.dim.alpha))
      .setOrigin(0, 0)
      .setDepth(UI_DEPTH + layers.dim)
    // The dim always takes the taps, so the world under a sheet is never touched through it. Only a tap that began on
    // it closes the sheet: a list dragged past the paper's edge lets go over the dim (#321).
    let pressed = false
    this.dim
      .setInteractive()
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => (pressed = true))
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
        if (this.closable && pressed) this.hide()
        pressed = false
      })
    this.frame = fixed(scene.add.image(0, 0, options.frameKey))
      .setOrigin(0, 0)
      .setDepth(UI_DEPTH + layers.frame)
    this.paper = fixed(scene.add.image(0, 0, options.paperKey))
      .setOrigin(0, 0)
      .setDepth(UI_DEPTH + layers.paper)
    this.paper.setInteractive()
    this.close = fixed(scene.add.image(0, 0, HUD_SCENE.closeButton)).setDepth(UI_DEPTH + layers.close)
    this.close.setInteractive().on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.hide())
    this.closeIcon = fixed(scene.add.image(0, 0, ICONS_KEY, iconFrame(scene, CLOSE_ICON))).setDepth(
      UI_DEPTH + layers.closeIcon,
    )
    this.setShown(false)
  }

  private get closable(): boolean {
    return this.options.closable ?? true
  }

  get isOpen(): boolean {
    return this.open
  }

  /** Closed and done dropping out: until then its dim still takes the taps. */
  get isGone(): boolean {
    return !this.open && !this.dim.visible
  }

  /** Open and done moving (scripted checks aim only at a still sheet). */
  get isSettled(): boolean {
    return this.open && this.offset === 0 && this.offsetX === 0
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return gameObject === this.dim || gameObject === this.paper || gameObject === this.close
  }

  /** Changes the frame and paper pictures (a sheet drawn for another row count). */
  setPictures(frameKey: string, paperKey: string): void {
    this.frame.setTexture(frameKey)
    this.paper.setTexture(paperKey)
    // The hit area was made at the first picture's size.
    ;(this.paper.input?.hitArea as Phaser.Geom.Rectangle | undefined)?.setSize(this.paper.width, this.paper.height)
  }

  /** Shows the sheet with the frame's top left at `place`; it springs in when it was closed. Returns whether it did. */
  show(place: { x: number; y: number }): boolean {
    const opening = !this.open
    this.open = true
    this.place = { x: Math.round(place.x), y: Math.round(place.y) }
    const { width, height } = this.scene.scale
    this.dim.setSize(width, height)
    ;(this.dim.input?.hitArea as Phaser.Geom.Rectangle | undefined)?.setSize(width, height)
    this.setShown(true)
    if (opening) this.springIn()
    else this.layout()
    return opening
  }

  /**
   * Shows the sheet sliding in sideways from `side` (-1 from the left, 1 from the right) as another sheet slides out:
   * the menu and the friends sheet trade places.
   */
  slideIn(place: { x: number; y: number }, side: -1 | 1): void {
    this.open = true
    this.place = { x: Math.round(place.x), y: Math.round(place.y) }
    const { width, height } = this.scene.scale
    this.dim.setSize(width, height)
    ;(this.dim.input?.hitArea as Phaser.Geom.Rectangle | undefined)?.setSize(width, height)
    this.setShown(true)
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
    if (!this.open) return
    this.open = false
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
  hide(): void {
    if (!this.open) return
    this.open = false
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

  /** Lays the sheet and the owner's content out again (after the owner changed what it shows). */
  layout(): void {
    const x = Math.round(this.place.x + this.offsetX)
    const y = Math.round(this.place.y + this.offset)
    const a = this.alpha
    const border = this.options.border
    this.dim.setAlpha(a)
    this.frame.setPosition(x, y).setAlpha(a)
    this.paper.setPosition(x + border, y + border).setAlpha(a)
    // A wide sheet can fill a small phone. Keep the whole X and its hit area inside the canvas.
    const right = this.scene.scale.width - Math.ceil(this.close.width / 2)
    this.close.setPosition(Math.min(right, x + this.frame.width - border), y + border).setAlpha(a)
    this.closeIcon.setPosition(this.close.x, this.close.y).setAlpha(a)
    this.options.layout(x, y, a)
  }

  /** +1 when the button that opened the sheet is below it, -1 when above. */
  private get towardsButton(): number {
    return this.options.from === 'below' ? 1 : -1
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
    for (const o of [this.dim, this.frame, this.paper]) o.setVisible(shown)
    for (const o of [this.close, this.closeIcon]) o.setVisible(shown && this.closable)
  }
}
