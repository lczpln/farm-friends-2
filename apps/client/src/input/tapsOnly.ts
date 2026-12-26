import Phaser from 'phaser'
import { BUTTON_TAP_MAX_TRAVEL_ART_PX } from '../constants/input'

type GameObject = Phaser.GameObjects.GameObject

interface Press {
  on: GameObject | undefined
  dragged: boolean
}

/** Phaser's own steps for one pointer, and the object it found under it (the top one only). */
interface InputSteps {
  _temp: GameObject[]
  processDownEvents(pointer: Phaser.Input.Pointer): number
  processMoveEvents(pointer: Phaser.Input.Pointer): number
  processUpEvents(pointer: Phaser.Input.Pointer): number
}

const dragHearers = new WeakSet<GameObject>()

/** This object works out its own drags (a swipe turns its page): it hears the release of every press begun on it. */
export function hearDrags(object: GameObject): void {
  dragHearers.add(object)
}

const travelled = (pointer: Phaser.Input.Pointer) =>
  Math.hypot(pointer.x - pointer.downX, pointer.y - pointer.downY) > BUTTON_TAP_MAX_TRAVEL_ART_PX

/**
 * Phaser tells an object `pointerup` whenever a finger lifts over it, so a drag of the map let go on a pin or a button
 * pressed it. In this scene an object hears it only for a tap: pressed on that object and never dragged away, even if
 * the finger came back. The scene's own `pointerup` still comes for every release.
 */
export function tapsOnly(scene: Phaser.Scene): void {
  const input = scene.input as unknown as InputSteps & Phaser.Input.InputPlugin
  const { processDownEvents, processMoveEvents, processUpEvents } = input
  const presses = new Map<number, Press>()

  input.processDownEvents = (pointer) => {
    presses.set(pointer.id, { on: input._temp[0], dragged: false })
    return processDownEvents.call(input, pointer)
  }
  input.processMoveEvents = (pointer) => {
    const press = presses.get(pointer.id)
    if (press && pointer.isDown && travelled(pointer)) press.dragged = true
    return processMoveEvents.call(input, pointer)
  }
  input.processUpEvents = (pointer) => {
    const press = presses.get(pointer.id)
    presses.delete(pointer.id)
    const over = input._temp
    const target = over[0]
    const dragged = !press || press.dragged || travelled(pointer)
    if (!target || (press?.on === target && (!dragged || dragHearers.has(target))))
      return processUpEvents.call(input, pointer)
    const { POINTER_UP, POINTER_UP_OUTSIDE } = Phaser.Input.Events
    if (pointer.upElement === scene.game.canvas) input.emit(POINTER_UP, pointer, over)
    else input.emit(POINTER_UP_OUTSIDE, pointer)
    return over.length
  }
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
    Object.assign(input, { processDownEvents, processMoveEvents, processUpEvents }),
  )
}
