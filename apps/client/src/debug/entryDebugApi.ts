import type Phaser from 'phaser'
import { currentTextField } from '../ui/TextField'
import { visibleButtons } from '../ui/PictureButton'
import { DEBUG_ENABLED } from './debugFlags'

/** What scripted checks can read and do on the entry screens (title, login, character, farm creation). */
export interface EntryDebugApi {
  /** Keys of the running scenes. */
  scenes(): string[]
  /** Labels of the buttons that can be pressed now. */
  buttons(): string[]
  /** Presses a button by its label; false when there is none. */
  press(label: string): boolean
  /** Types into the text field on screen, as the keyboard would. */
  typeFarmName(name: string): boolean
}

declare global {
  interface Window {
    __ff2entry?: EntryDebugApi
  }
}

export function exposeEntryDebugApi(game: Phaser.Game): void {
  if (!DEBUG_ENABLED) return
  window.__ff2entry = {
    scenes: () => game.scene.getScenes(true).map((scene) => scene.scene.key),
    buttons: () => visibleButtons().map((button) => button.label),
    press: (label) => {
      const button = visibleButtons().find((candidate) => candidate.label === label)
      button?.press()
      return button !== undefined
    },
    typeFarmName: (name) => {
      const field = currentTextField()
      if (field) field.value = name
      return field !== undefined
    },
  }
}
