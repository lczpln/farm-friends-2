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

/** A field drawn somewhere other than an entry screen. */
export interface TextFieldOptions {
  /** The slot picture (default: the entry screens' field). */
  slotKey?: string
  /** Over a scrolling world (the farm, the village): fixed to the screen, and the world's keys sleep while typing. */
  fixed?: boolean
}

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
  /** How many letters at the start are left out so what is being typed stays inside the slot. */
  private hidden = 0
  /** Destroyed during a frame: the frame's last update call must not touch the destroyed parts. */
  private destroyed = false

  constructor(
    private readonly scene: Phaser.Scene,
    centreX: number,
    centreY: number,
    placeholder: string,
    maxLength: number,
    onSubmit: () => void,
    options: TextFieldOptions = {},
  ) {
    this.slot = scene.add.image(Math.round(centreX), Math.round(centreY), options.slotKey ?? ENTRY_SCENE.textField)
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
      if (event.key !== 'Escape') return
      // The first Esc only leaves the field, with what was typed; the next one closes the window it is on.
      event.stopPropagation()
      this.input.blur()
    })
    if (options.fixed) this.fixToScreen()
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
    this.icon = addIcon(this.scene, right - ICON_INSET, this.slot.y, iconId)
      .setDepth(this.slot.depth)
      .setScrollFactor(this.slot.scrollFactorX, this.slot.scrollFactorY)
    return this
  }

  /** Calls back on every change of the text (typed, pasted, filled in by the browser or set by code). */
  onInput(listener: (value: string) => void): void {
    this.listeners.push(listener)
  }

  /** Moves the field to a new middle (a sheet springing in), at that fade. */
  moveTo(centreX: number, centreY: number, alpha = 1): void {
    const dx = Math.round(centreX) - this.slot.x
    const dy = Math.round(centreY) - this.slot.y
    for (const part of this.parts()) part.setPosition(part.x + dx, part.y + dy)
    this.slot.setAlpha(alpha)
    this.shown.setAlpha(alpha)
    this.icon?.setAlpha(alpha)
    this.placeholder.setAlpha(alpha * PLACEHOLDER_ALPHA)
    if (dx !== 0 || dy !== 0) this.place()
  }

  /** The slot's middle and width on the screen. */
  get centre(): { x: number; y: number } {
    return { x: this.slot.x, y: this.slot.y }
  }

  /** Shakes the slot: it has to be filled first. */
  shake(): void {
    shakeFeel(this.scene, this.parts(), FIELD_SHAKE)
  }

  focus(): void {
    this.input.focus()
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    fieldsOnScreen.delete(this)
    this.input.blur()
    this.input.remove()
    for (const part of this.parts()) part.destroy()
    this.scene.scale.off(Phaser.Scale.Events.RESIZE, this.place, this)
    this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.update, this)
  }

  /**
   * Over a scrolling world: drawn where the camera does not move it, and while the player types the scene's keys
   * (WASD walks, E opens) sleep and let every key reach the field.
   */
  private fixToScreen(): void {
    for (const part of this.parts()) part.setScrollFactor(0)
    const keyboard = this.scene.input.keyboard
    if (!keyboard) return
    this.input.addEventListener('focus', () => {
      keyboard.enabled = false
      keyboard.disableGlobalCapture()
    })
    const wake = () => {
      keyboard.enabled = true
      keyboard.enableGlobalCapture()
    }
    this.input.addEventListener('blur', wake)
    this.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, wake)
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
    if (this.destroyed) return
    if (this.input.value !== this.heard) {
      this.hidden = this.overflow(this.input.value)
      this.heard = this.input.value
      for (const listener of this.listeners) listener(this.heard)
    }
    const focused = document.activeElement === this.input
    const blinkOn = Math.floor(this.scene.time.now / TIMING.promptBlinkMs) % 2 === 0
    const text = this.shownValue() + (focused && blinkOn ? CARET : '')
    if (this.shown.text !== text) this.shown.setText(text)
    this.placeholder.setVisible(this.input.value.length === 0 && !focused)
  }

  private shownValue(): string {
    return [...this.input.value].slice(this.hidden).join('')
  }

  /** How many of the text's first letters do not fit the slot along with the rest and the caret. */
  private overflow(value: string): number {
    const letters = [...value]
    const iconRoom = this.icon ? ICON_INSET * 2 - TEXT_INSET : 0
    const room = this.slot.width - TEXT_INSET * 2 - iconRoom
    const before = this.shown.text
    let hidden = 0
    while (hidden < letters.length && this.shown.setText(letters.slice(hidden).join('') + CARET).width > room) hidden++
    this.shown.setText(before)
    return hidden
  }
}
