import Phaser from 'phaser'
import { atDensity } from '@ff2/shared'
import { FIELD_SHAKE, HUD_FONT_KEY, TIMING } from '../constants/entry'
import { ENTRY_SCENE } from '../constants/entryArt'
import { GAME_PARENT_ELEMENT_ID } from '../constants/render'
import { addText } from './entryText'
import { addIcon } from './icons'
import { shakeFeel } from './kit/feel'

const CARET = '_'
/** The typed text's distance from the slot's left edge (art px). */
const TEXT_INSET = atDensity(5)
/** The placeholder reads on the dark slot (0.45 was too faint) yet never as a typed name (0.75 did, critic r1). */
const PLACEHOLDER_ALPHA = 0.6
/** A drawn icon at the slot's right end sits this far in from the edge (to its middle). */
const ICON_INSET = atDensity(10)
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
  private icon: Phaser.GameObjects.Image | undefined
  private readonly listeners: ((value: string) => void)[] = []
  /** The text the listeners last heard of; checked every frame, so every way the text changes is caught. */
  private heard = ''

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
    this.placeholder = addText(scene, left, centreY, HUD_FONT_KEY, placeholder, 0, 0.5).setAlpha(PLACEHOLDER_ALPHA)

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
    for (const object of this.parts()) object.setDepth(depth)
    return this
  }

  /** A drawn icon at the slot's right end (the pencil says it can be written in). */
  addIcon(iconId: string): this {
    const right = this.slot.x + Math.floor(this.slot.width / 2)
    this.icon = addIcon(this.scene, right - ICON_INSET, this.slot.y, iconId).setDepth(this.slot.depth)
    return this
  }

  /** Calls back on every change of the text (typed, pasted, filled in by the browser or set by code). */
  onInput(listener: (value: string) => void): void {
    this.listeners.push(listener)
  }

  /** Shakes the slot: it has to be filled first. */
  shake(): void {
    shakeFeel(this.scene, this.parts(), FIELD_SHAKE)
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

  /** The field's drawn parts (slot, text, placeholder, icon). */
  parts(): (Phaser.GameObjects.Image | Phaser.GameObjects.BitmapText)[] {
    return this.icon ? [this.slot, this.shown, this.placeholder, this.icon] : [this.slot, this.shown, this.placeholder]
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
    if (this.input.value !== this.heard) {
      this.heard = this.input.value
      for (const listener of this.listeners) listener(this.heard)
    }
    const focused = document.activeElement === this.input
    const blinkOn = Math.floor(this.scene.time.now / TIMING.promptBlinkMs) % 2 === 0
    const text = this.input.value + (focused && blinkOn ? CARET : '')
    if (this.shown.text !== text) this.shown.setText(text)
    this.placeholder.setVisible(this.input.value.length === 0 && !focused)
  }
}
