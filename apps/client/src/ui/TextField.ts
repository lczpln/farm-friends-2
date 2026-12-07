import Phaser from 'phaser'
import { atDensity } from '@ff2/shared'
import { HUD_FONT_KEY, TIMING } from '../constants/entry'
import { ENTRY_SCENE } from '../constants/entryArt'
import { GAME_PARENT_ELEMENT_ID } from '../constants/render'
import { addText } from './entryText'

const CARET = '_'
/** The typed text's distance from the slot's left edge (art px). */
const TEXT_INSET = atDensity(5)
/** Phones zoom into inputs whose text is under 16 CSS px; the input is invisible, so size it up. */
const INPUT_FONT_CSS_PX = 16

const fieldsOnScreen = new Set<TextField>()
/** The text field on screen, if any (scripted checks type into it). */
export const currentTextField = (): TextField | undefined => [...fieldsOnScreen].at(-1)

/**
 * A text field drawn in the game's style (a dark wood slot, the HUD font, a blinking caret) that types through a
 * real, invisible <input> laid over it: the phone shows its own keyboard, accents and autocorrect work, and a tap on
 * the field focuses it.
 */
export class TextField {
  readonly input: HTMLInputElement
  private readonly slot: Phaser.GameObjects.Image
  private readonly shown: Phaser.GameObjects.BitmapText
  private readonly placeholder: Phaser.GameObjects.BitmapText

  constructor(
    private readonly scene: Phaser.Scene,
    centreX: number,
    centreY: number,
    placeholder: string,
    maxLength: number,
    onSubmit: () => void,
  ) {
    this.slot = scene.add.image(Math.round(centreX), Math.round(centreY), ENTRY_SCENE.textField)
    const left = this.slot.x - Math.floor(this.slot.width / 2) + TEXT_INSET
    this.shown = addText(scene, left, centreY, HUD_FONT_KEY, '', 0, 0.5)
    this.placeholder = addText(scene, left, centreY, HUD_FONT_KEY, placeholder, 0, 0.5).setAlpha(0.45)

    this.input = document.createElement('input')
    Object.assign(this.input, { type: 'text', maxLength, autocomplete: 'off', spellcheck: false, enterKeyHint: 'done' })
    this.input.setAttribute('aria-label', placeholder)
    Object.assign(this.input.style, {
      position: 'absolute',
      opacity: '0',
      border: '0',
      padding: '0',
      fontSize: `${INPUT_FONT_CSS_PX}px`,
      touchAction: 'manipulation',
    } satisfies Partial<CSSStyleDeclaration>)
    this.input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') onSubmit()
    })
    document.getElementById(GAME_PARENT_ELEMENT_ID)?.appendChild(this.input)
    this.place()

    fieldsOnScreen.add(this)
    scene.scale.on(Phaser.Scale.Events.RESIZE, this.place, this)
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.update, this)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy())
  }

  get value(): string {
    return this.input.value
  }

  set value(text: string) {
    this.input.value = text
  }

  /** The slot's height in art px, for laying out what comes below. */
  get height(): number {
    return this.slot.height
  }

  setDepth(depth: number): this {
    for (const object of [this.slot, this.shown, this.placeholder]) object.setDepth(depth)
    return this
  }

  focus(): void {
    this.input.focus()
  }

  destroy(): void {
    fieldsOnScreen.delete(this)
    this.input.remove()
    this.scene.scale.off(Phaser.Scale.Events.RESIZE, this.place, this)
    this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.update, this)
  }

  /** Lays the <input> over the slot, in page pixels. */
  private place(): void {
    const canvas = this.scene.game.canvas.getBoundingClientRect()
    const parent = this.input.parentElement?.getBoundingClientRect() ?? { left: 0, top: 0 }
    const cssPerArtPixel = canvas.width / this.scene.scale.width
    const left = this.slot.x - this.slot.width / 2
    const top = this.slot.y - this.slot.height / 2
    Object.assign(this.input.style, {
      left: `${canvas.left - parent.left + left * cssPerArtPixel}px`,
      top: `${canvas.top - parent.top + top * cssPerArtPixel}px`,
      width: `${this.slot.width * cssPerArtPixel}px`,
      height: `${this.slot.height * cssPerArtPixel}px`,
    })
  }

  private update(): void {
    const focused = document.activeElement === this.input
    const blinkOn = Math.floor(this.scene.time.now / TIMING.promptBlinkMs) % 2 === 0
    const text = this.input.value + (focused && blinkOn ? CARET : '')
    if (this.shown.text !== text) this.shown.setText(text)
    this.placeholder.setVisible(this.input.value.length === 0 && !focused)
  }
}
