import Phaser from 'phaser'
import { LABEL_FONT_KEY } from '../constants/ui'
import { ENTRY_SCENE } from '../constants/entryArt'
import { LAYOUT, TIMING } from '../constants/entry'
import { addText } from './entryText'

const CONTINUE_MARK = '↓'

/** Every speech box on screen, so scripted checks can see where they are. */
const liveBoxes = new Set<DialogBox>()
export const visibleDialogBoxes = (): DialogBox[] =>
  [...liveBoxes].filter((box) => box.container.visible && box.container.active)

/**
 * A paper speech box at the bottom of the screen: the speaker's name, then the line typed out letter by letter.
 * A tap finishes the line, the next tap moves on. Time comes from the scene clock, so a slow frame skips letters
 * instead of slowing the text down.
 */
export class DialogBox {
  readonly container: Phaser.GameObjects.Container
  private readonly paper: Phaser.GameObjects.Image
  private readonly body: Phaser.GameObjects.BitmapText
  private readonly mark: Phaser.GameObjects.BitmapText
  private lines: readonly string[] = []
  private lineIndex = 0
  private lineStartedAt = 0
  private onDone: () => void = () => {}

  constructor(
    private readonly scene: Phaser.Scene,
    centreX: number,
    bottom: number,
    speaker: string,
  ) {
    const paper = scene.add.image(0, 0, ENTRY_SCENE.dialogBox)
    this.paper = paper
    const left = -Math.floor(paper.width / 2) + LAYOUT.dialogPadding
    const top = -Math.floor(paper.height / 2) + LAYOUT.dialogPadding
    const name = addText(scene, left, top, LABEL_FONT_KEY, `${speaker}:`, 0, 0)
    this.body = addText(scene, left, top + name.height + LAYOUT.textLineGap, LABEL_FONT_KEY, '', 0, 0)
    this.body.setMaxWidth(paper.width - LAYOUT.dialogPadding * 2)
    this.mark = addText(scene, -left, -top + LAYOUT.dialogPadding / 2, LABEL_FONT_KEY, CONTINUE_MARK, 1, 1)
    this.container = scene.add.container(Math.round(centreX), Math.round(bottom - paper.height / 2), [
      paper,
      name,
      this.body,
      this.mark,
    ])
    paper.setInteractive({ useHandCursor: true }).on(Phaser.Input.Events.POINTER_UP, () => this.advance())
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.update, this)
    liveBoxes.add(this)
    this.container.once(Phaser.GameObjects.Events.DESTROY, () => {
      liveBoxes.delete(this)
      scene.events.off(Phaser.Scenes.Events.UPDATE, this.update, this)
    })
  }

  get height(): number {
    return this.paper.height
  }

  /** Where the paper is on screen, in art px. */
  bounds(): Phaser.Geom.Rectangle {
    return this.paper.getBounds()
  }

  /** Plays the lines in order; `onDone` runs after the last one is tapped away. */
  say(lines: readonly string[], onDone: () => void): void {
    this.lines = lines
    this.onDone = onDone
    this.startLine(0)
  }

  /** Finishes the typing, or goes to the next line. */
  advance(): void {
    if (!this.lineFinished()) {
      this.lineStartedAt = Number.NEGATIVE_INFINITY
      return
    }
    if (this.lineIndex + 1 < this.lines.length) this.startLine(this.lineIndex + 1)
    else this.onDone()
  }

  private startLine(index: number): void {
    this.lineIndex = index
    this.lineStartedAt = this.scene.time.now
  }

  private currentLine(): string {
    return this.lines[this.lineIndex] ?? ''
  }

  private shownCharacters(): number {
    return Math.floor((this.scene.time.now - this.lineStartedAt) / TIMING.typewriterCharMs)
  }

  private lineFinished(): boolean {
    return this.shownCharacters() >= this.currentLine().length
  }

  private update(): void {
    const line = this.currentLine()
    const shown = Math.min(line.length, this.shownCharacters())
    if (this.body.text.length !== shown) this.body.setText(line.slice(0, shown))
    const blinkOn = Math.floor(this.scene.time.now / TIMING.promptBlinkMs) % 2 === 0
    this.mark.setVisible(shown === line.length && blinkOn)
  }
}
