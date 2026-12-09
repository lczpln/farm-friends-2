import Phaser from 'phaser'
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
  typeName(name: string): boolean
  /** The bitmap texts shown by the running scenes (messages such as "no connection"). */
  texts(): string[]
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
    typeName: (name) => {
      const field = currentTextField()
      if (field) field.value = name
      return field !== undefined
    },
    texts: () => game.scene.getScenes(true).flatMap((scene) => shownTexts(scene.children.list)),
  }
}

/** The visible bitmap texts among these objects, inside visible containers too. */
function shownTexts(objects: readonly Phaser.GameObjects.GameObject[]): string[] {
  return objects.flatMap((object) => {
    if (object instanceof Phaser.GameObjects.Container) return object.visible ? shownTexts(object.list) : []
    if (object instanceof Phaser.GameObjects.BitmapText && object.visible) return [object.text]
    return []
  })
}
