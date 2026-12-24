import Phaser from 'phaser'
import { ENTRY_DEPTH } from '../constants/entry'
import { currentTextField } from '../ui/TextField'
import { visibleButtons } from '../ui/liveButtons'
import { visibleDialogBoxes } from '../ui/DialogBox'
import { loadingHenState, loadingHensShown, type HenState } from '../ui/LoadingHen'
import { DEBUG_ENABLED } from './debugFlags'

/** A box on screen in art px. */
export interface ScreenRect {
  x: number
  y: number
  width: number
  height: number
}

/** Where the widgets that take taps are, so scripted checks can tell they do not cover each other. */
export interface EntryLayout {
  screen: { width: number; height: number }
  buttons: { label: string; rect: ScreenRect }[]
  dialogs: ScreenRect[]
}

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
  /** The buttons and speech boxes on screen now. */
  layout(): EntryLayout
  /** Panels, texts and buttons (not the backdrop) that run past the screen's edge: should be none. */
  offscreen(): string[]
  /** The bitmap texts shown by the running scenes (messages such as "no connection"). */
  texts(): string[]
  /** The title's loading hen: where her feet are and what she plays; null when she is not on screen. */
  hen(): HenState | null
  /** How many loading hens have come on screen so far (each load, the title's and every map's, shows one). */
  hensShown(): number
}

declare global {
  interface Window {
    __ff2entry?: EntryDebugApi
  }
}

const toRect = (bounds: Phaser.Geom.Rectangle): ScreenRect => ({
  x: bounds.x,
  y: bounds.y,
  width: bounds.width,
  height: bounds.height,
})

/** The pieces laid over the backdrop: pictures, texts and containers at widget depth or above. */
type Piece = Phaser.GameObjects.Image | Phaser.GameObjects.BitmapText | Phaser.GameObjects.Container
const isPiece = (object: Phaser.GameObjects.GameObject): object is Piece =>
  object instanceof Phaser.GameObjects.Image ||
  object instanceof Phaser.GameObjects.BitmapText ||
  object instanceof Phaser.GameObjects.Container

/**
 * What of a piece is painted. Phaser measures a cropped image by its whole picture, so a sheet cut from a bigger one
 * (CutPaper) would seem to run past the screen: its cut is measured instead, inside containers too.
 */
function paintedBounds(piece: Piece): Phaser.Geom.Rectangle {
  if (piece instanceof Phaser.GameObjects.Container) {
    const parts = piece.list.filter((part): part is Piece => isPiece(part) && part.visible).map(paintedBounds)
    if (parts.length === 0) return piece.getBounds()
    return parts.reduce((all, part) => Phaser.Geom.Rectangle.Union(all, part))
  }
  const bounds = piece.getBounds()
  if (!(piece instanceof Phaser.GameObjects.Image) || !piece.isCropped) return bounds
  const { x, y, width, height } = (piece as unknown as { _crop: ScreenRect })._crop
  const [scaleX, scaleY] = [bounds.width / piece.width, bounds.height / piece.height]
  return new Phaser.Geom.Rectangle(bounds.x + x * scaleX, bounds.y + y * scaleY, width * scaleX, height * scaleY)
}

function offscreenPieces(game: Phaser.Game): string[] {
  const { width, height } = game.scale
  const found: string[] = []
  for (const scene of game.scene.getScenes(true)) {
    for (const object of scene.children.list) {
      if (!isPiece(object) || !object.visible || object.depth < ENTRY_DEPTH.widgets) continue
      const bounds = paintedBounds(object)
      if (bounds.x < 0 || bounds.y < 0 || bounds.right > width || bounds.bottom > height) {
        const name = object instanceof Phaser.GameObjects.Image ? object.texture.key : object.type
        found.push(`${scene.scene.key}:${name}@${bounds.x},${bounds.y} ${bounds.width}x${bounds.height}`)
      }
    }
  }
  return found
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
    layout: () => ({
      screen: { width: game.scale.width, height: game.scale.height },
      buttons: visibleButtons().map((button) => ({ label: button.label, rect: toRect(button.bounds()) })),
      dialogs: visibleDialogBoxes().map((box) => toRect(box.bounds())),
    }),
    offscreen: () => offscreenPieces(game),
    texts: () => game.scene.getScenes(true).flatMap((scene) => shownTexts(scene.children.list)),
    hen: () => loadingHenState(),
    hensShown: () => loadingHensShown(),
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
