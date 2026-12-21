import Phaser from 'phaser'
import { CONTINUE_MARK, LABEL_FONT_KEY } from '../constants/ui'
import { ENTRY_SCENE } from '../constants/entryArt'
import { LAYOUT, TIMING } from '../constants/entry'
import { addText } from './entryText'
import { continueMarkLayout, splitIntoPages } from './dialogPages'
import { addSpeechPortrait, speechHead, type SpeakerId } from './speechPortrait'
import { DialogVoice } from '../audio/dialogVoice'

/** A fitted box keeps the sheet's corners whole and never gets shorter than this many lines of text. */
const DIALOG_FIT_CORNER = LAYOUT.dialogPadding
const DIALOG_FIT_MIN_LINES = 2

/** Every speech box on screen, so scripted checks can see where they are. */
const liveBoxes = new Set<DialogBox>()
export const visibleDialogBoxes = (): DialogBox[] =>
  [...liveBoxes].filter((box) => box.container.visible && box.container.active)

/**
 * A paper speech box at the bottom of the screen: the speaker's name, then the line typed out letter by letter.
 * A tap finishes the line, the next tap moves on. Time comes from the scene clock, so a slow frame skips letters
 * instead of slowing the text down. With a `speak`, the speaker's voice babbles the line as it types (DialogVoice).
 */
export class DialogBox {
  readonly container: Phaser.GameObjects.Container
  private readonly paper: Phaser.GameObjects.Image | Phaser.GameObjects.NineSlice
  private readonly name: Phaser.GameObjects.BitmapText
  /** Where the box's bottom edge stands on the screen. */
  private bottom: number
  private readonly body: Phaser.GameObjects.BitmapText
  private readonly mark: Phaser.GameObjects.BitmapText
  /** The tallest text that fits under the speaker's name. */
  private readonly bodyMaxHeight: number
  private lines: readonly string[] = []
  private lineIndex = 0
  private lineStartedAt = 0
  private onDone: () => void = () => {}
  /** Whether the line on show is still typing out, as last told to `onSpeaking`. */
  private speaking = false
  private onSpeaking: (speaking: boolean) => void = () => {}
  private readonly voice: DialogVoice | undefined
  private holdsLastPage = false
  private portrait?: ReturnType<typeof addSpeechPortrait>
  private speakerId?: SpeakerId

  constructor(
    private readonly scene: Phaser.Scene,
    centreX: number,
    bottom: number,
    speaker: string,
    speak?: (semitones: number) => void,
    /** Fit the paper's height to the tallest page (at least DIALOG_FIT_MIN_LINES lines) instead of the full sheet. */
    private readonly fitsText = false,
    private readonly speechSpeed = 1,
  ) {
    this.voice = speak && new DialogVoice(speak)
    this.bottom = bottom
    const sheet = scene.textures.getFrame(ENTRY_SCENE.dialogBox)
    const corner = DIALOG_FIT_CORNER
    const paper = fitsText
      ? scene.add.nineslice(
          0,
          0,
          ENTRY_SCENE.dialogBox,
          undefined,
          sheet.width,
          sheet.height,
          corner,
          corner,
          corner,
          corner,
        )
      : scene.add.image(0, 0, ENTRY_SCENE.dialogBox)
    this.paper = paper
    this.name = addText(scene, 0, 0, LABEL_FONT_KEY, `${speaker}:`, 0, 0)
    this.body = addText(scene, 0, 0, LABEL_FONT_KEY, '', 0, 0)
    this.body.setMaxWidth(paper.width - LAYOUT.dialogPadding * 2)
    this.bodyMaxHeight = paper.height - LAYOUT.dialogPadding * 2 - this.name.height - LAYOUT.textLineGap
    this.mark = addText(scene, 0, 0, LABEL_FONT_KEY, CONTINUE_MARK, 1, 1)
    this.container = scene.add.container(Math.round(centreX), 0, [paper, this.name, this.body, this.mark])
    this.layout()
    paper.setInteractive({ useHandCursor: true }).on(Phaser.Input.Events.POINTER_UP, () => this.advance())
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.update, this)
    liveBoxes.add(this)
    this.container.once(Phaser.GameObjects.Events.DESTROY, () => {
      liveBoxes.delete(this)
      scene.events.off(Phaser.Scenes.Events.UPDATE, this.update, this)
    })
  }

  /** The speaker belongs to this box only. Replacing the box while loading discards the result. */
  showSpeaker(id: SpeakerId): void {
    if (this.speakerId === id) return
    this.speakerId = id
    this.portrait?.disc.destroy()
    this.portrait?.head.destroy()
    this.portrait = undefined
    void speechHead(this.scene, id).then((key) => {
      if (!key || this.speakerId !== id || this.portrait || !this.container.active || !this.scene.sys.isActive()) return
      this.portrait = addSpeechPortrait(this.scene, key, () => this.advance())
      this.container.add([this.portrait.disc, this.portrait.head])
      this.portrait.place(this.paper.width, this.paper.height)
    })
  }

  /** Leave taps on the paper and the portrait to this box. */
  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return gameObject === this.paper || gameObject === this.portrait?.disc
  }

  get height(): number {
    return this.paper.height
  }

  /** Where the paper is on screen, in art px. */
  bounds(): Phaser.Geom.Rectangle {
    return this.paper.getBounds()
  }

  /** Moves the box so its bottom edge stands at `bottom` (screen px). */
  setBottom(bottom: number): void {
    this.bottom = bottom
    this.layout()
  }

  /** Places the paper's text inside it and the box on its bottom edge. */
  private layout(): void {
    const { paper } = this
    const left = -Math.floor(paper.width / 2) + LAYOUT.dialogPadding
    const top = -Math.floor(paper.height / 2) + LAYOUT.dialogPadding
    this.name.setPosition(left, top)
    this.body.setPosition(left, top + this.name.height + LAYOUT.textLineGap)
    const mark = continueMarkLayout(paper.width, LAYOUT.dialogPadding, this.mark.width)
    this.mark.setScale(mark.scale).setPosition(mark.x, -top + LAYOUT.dialogPadding / 2)
    this.container.setY(Math.round(this.bottom - paper.height / 2))
    this.portrait?.place(paper.width, paper.height)
  }

  /** Shrinks a fitted paper to its tallest page, keeping room for at least DIALOG_FIT_MIN_LINES lines. */
  private fitToPages(): void {
    if (!(this.paper instanceof Phaser.GameObjects.NineSlice)) return
    const least = this.body.setText(Array(DIALOG_FIT_MIN_LINES).fill('A').join('\n')).height
    const tallest = Math.max(least, ...this.lines.map((page) => this.body.setText(page).height))
    this.body.setText('')
    const height = LAYOUT.dialogPadding * 2 + this.name.height + LAYOUT.textLineGap + tallest
    this.paper.setSize(this.paper.width, Math.min(this.paper.height, Math.ceil(height)))
    this.layout()
  }

  /** Plays the lines in order, a long one over several pages; `onDone` runs after the last one is tapped away. */
  say(lines: readonly string[], onDone: () => void): void {
    this.lines = lines.flatMap((line) => splitIntoPages(line, (text) => this.bodyFits(text)))
    if (this.fitsText) this.fitToPages()
    this.onDone = onDone
    this.startLine(0)
  }

  /** Told true when a line starts typing out and false when it is all shown (the speaker gestures meanwhile). */
  whileSpeaking(listener: (speaking: boolean) => void): void {
    this.onSpeaking = listener
  }

  /** The last page stays until the caller closes the box: it shows no mark to tap on. */
  holdLastPage(): void {
    this.holdsLastPage = true
  }

  /** Whether a page follows the one on show (a long line runs over several). */
  get hasNextPage(): boolean {
    return this.lineIndex + 1 < this.lines.length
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

  /** Whether the text, wrapped to the box's width, fits under the name (measured on the body, cleared after). */
  private bodyFits(text: string): boolean {
    const fits = this.body.setText(text).height <= this.bodyMaxHeight
    this.body.setText('')
    return fits
  }

  private startLine(index: number): void {
    this.lineIndex = index
    this.lineStartedAt = this.scene.time.now
    this.voice?.startLine(this.currentLine())
  }

  private currentLine(): string {
    return this.lines[this.lineIndex] ?? ''
  }

  private shownCharacters(): number {
    return Math.floor(((this.scene.time.now - this.lineStartedAt) * this.speechSpeed) / TIMING.typewriterCharMs)
  }

  private lineFinished(): boolean {
    return this.shownCharacters() >= this.currentLine().length
  }

  private update(): void {
    const line = this.currentLine()
    const shown = Math.min(line.length, this.shownCharacters())
    if (this.body.text.length !== shown) this.body.setText(line.slice(0, shown))
    this.voice?.reached(shown)
    const speaking = shown < line.length
    if (speaking !== this.speaking) {
      this.speaking = speaking
      this.onSpeaking(speaking)
    }
    const blinkOn = Math.floor(this.scene.time.now / TIMING.promptBlinkMs) % 2 === 0
    const tappable = this.hasNextPage || !this.holdsLastPage
    this.mark.setVisible(shown === line.length && blinkOn && tappable)
  }
}
