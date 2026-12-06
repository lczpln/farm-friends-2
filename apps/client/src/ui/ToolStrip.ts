import Phaser from 'phaser'
import { LABEL_FONT_KEY, PAPER_PANEL_CORNER, PAPER_PANEL_KEY, TEXT, TOOL_STRIP, UI_DEPTH } from '../constants/ui'

/**
 * The paper strip shown while a tool is in hand (way 3): "Na mão: <action>" and a "Pronto" button that puts the
 * tool down. Fixed to the screen at the bottom centre, in thumb reach.
 */
export class ToolStrip {
  private readonly panel: Phaser.GameObjects.NineSlice
  private readonly label: Phaser.GameObjects.BitmapText
  private readonly button: Phaser.GameObjects.NineSlice
  private readonly buttonLabel: Phaser.GameObjects.BitmapText

  constructor(
    private readonly scene: Phaser.Scene,
    onDone: () => void,
  ) {
    const slice = (width: number, height: number) =>
      scene.add
        .nineslice(0, 0, PAPER_PANEL_KEY, undefined, width, height, ...cornerSlices())
        .setScrollFactor(0)
        .setDepth(UI_DEPTH)
    this.panel = slice(TOOL_STRIP.height, TOOL_STRIP.height)
    this.label = scene.add
      .bitmapText(0, 0, LABEL_FONT_KEY, '')
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + 1)
    this.button = slice(TOOL_STRIP.buttonHeight, TOOL_STRIP.buttonHeight)
    // Text over its paper: one depth step above the panels.
    this.buttonLabel = scene.add
      .bitmapText(0, 0, LABEL_FONT_KEY, TEXT.done)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + 1)
    this.button.setSize(this.buttonLabel.width + TOOL_STRIP.buttonPadding * 2, TOOL_STRIP.buttonHeight)
    this.button.setInteractive().on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, onDone)
    this.hide()
    scene.scale.on(Phaser.Scale.Events.RESIZE, () => this.layout())
  }

  get isShown(): boolean {
    return this.panel.visible
  }

  /** Whether a game object is part of the strip (taps on it are not taps on the ground). */
  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return gameObject === this.panel || gameObject === this.button
  }

  /** The "Pronto" button's centre in screen art px, or undefined while hidden. */
  doneButtonCentre(): { x: number; y: number } | undefined {
    if (!this.isShown) return undefined
    return { x: this.button.x + this.button.width / 2, y: this.button.y + this.button.height / 2 }
  }

  show(actionLabel: string): void {
    this.label.setText(`${TEXT.toolInHand} ${actionLabel}`)
    for (const part of this.parts()) part.setVisible(true)
    this.layout()
  }

  hide(): void {
    for (const part of this.parts()) part.setVisible(false)
  }

  private parts() {
    return [this.panel, this.label, this.button, this.buttonLabel]
  }

  private layout(): void {
    const width = TOOL_STRIP.padding * 2 + this.label.width + TOOL_STRIP.gap + this.button.width
    const left = Math.round((this.scene.scale.width - width) / 2)
    const top = this.scene.scale.height - TOOL_STRIP.bottomMargin - TOOL_STRIP.height
    const middle = top + TOOL_STRIP.height / 2
    this.panel.setSize(width, TOOL_STRIP.height).setOrigin(0, 0).setPosition(left, top)
    // Text sits on whole art pixels from its top left: a half-pixel origin makes the sampler drop glyph columns.
    const textTop = (text: Phaser.GameObjects.BitmapText) => Math.round(middle - text.height / 2)
    this.label.setOrigin(0, 0).setPosition(left + TOOL_STRIP.padding, textTop(this.label))
    const buttonLeft = left + width - TOOL_STRIP.padding - this.button.width
    this.button.setOrigin(0, 0).setPosition(buttonLeft, Math.round(middle - this.button.height / 2))
    const buttonTextLeft = Math.round(buttonLeft + (this.button.width - this.buttonLabel.width) / 2)
    this.buttonLabel.setOrigin(0, 0).setPosition(buttonTextLeft, textTop(this.buttonLabel))
  }
}

/** Nine-slice margins: the panel's rounded corners stay whole. */
function cornerSlices(): [number, number, number, number] {
  return [PAPER_PANEL_CORNER, PAPER_PANEL_CORNER, PAPER_PANEL_CORNER, PAPER_PANEL_CORNER]
}
