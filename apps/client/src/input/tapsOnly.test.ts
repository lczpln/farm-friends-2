import type Phaser from 'phaser'
import { beforeEach, expect, it, vi } from 'vitest'
import { BUTTON_TAP_MAX_TRAVEL_ART_PX } from '../constants/input'
import { hearDrags, tapsOnly } from './tapsOnly'

vi.mock('phaser', () => ({
  default: {
    Input: { Events: { POINTER_UP: 'pointerup', POINTER_UP_OUTSIDE: 'pointerupoutside' } },
    Scenes: { Events: { SHUTDOWN: 'shutdown' } },
  },
}))

const canvas = {}
const FAR = BUTTON_TAP_MAX_TRAVEL_ART_PX + 1
const pin = { name: 'pin' }
const bag = { name: 'bag' }
let pressed: unknown[]
let released: unknown[][]
let input: ReturnType<typeof fakeInput>

/** Phaser's steps, told what lies under the finger by `_temp`. */
function fakeInput() {
  return {
    _temp: [] as unknown[],
    processDownEvents: (_pointer: unknown) => 0,
    processMoveEvents: (_pointer: unknown) => 0,
    processUpEvents(_pointer: unknown) {
      pressed.push(...this._temp)
      this.emit('pointerup', _pointer, this._temp)
      return this._temp.length
    },
    emit: (_event: string, _pointer: unknown, over: unknown[]) => released.push(over),
  }
}

/** One finger's way: what it is over at each point, x from where it went down. */
function gesture(...way: { x: number; over?: unknown }[]) {
  const at = ({ x, over }: { x: number; over?: unknown }) => {
    input._temp = over ? [over] : []
    return { id: 1, x, y: 0, downX: way[0]!.x, downY: 0, isDown: true, upElement: canvas }
  }
  input.processDownEvents(at(way[0]!))
  for (const point of way.slice(1)) input.processMoveEvents(at(point))
  input.processUpEvents(at(way.at(-1)!))
}

beforeEach(() => {
  pressed = []
  released = []
  input = fakeInput()
  tapsOnly({ input, game: { canvas }, events: { once: () => undefined } } as unknown as Phaser.Scene)
})

it('presses a button on a tap, a thumb that rolls a little included', () => {
  gesture({ x: 0, over: pin }, { x: BUTTON_TAP_MAX_TRAVEL_ART_PX, over: pin })
  expect(pressed).toEqual([pin])
})

it('presses nothing when a drag of the map ends on a button, and the scene still hears the release', () => {
  gesture({ x: 0 }, { x: FAR, over: pin })
  expect(pressed).toEqual([])
  expect(released).toEqual([[pin]])
})

it('presses nothing when a short slide goes from one button to its neighbour', () => {
  gesture({ x: 0, over: bag }, { x: 4, over: pin })
  expect(pressed).toEqual([])
})

it('presses nothing when the finger drags away from a button and comes back to it', () => {
  gesture({ x: 0, over: pin }, { x: FAR }, { x: 0, over: pin })
  expect(pressed).toEqual([])
})

it('tells an object that reads its own drags about those begun on it only', () => {
  const page = {} as Phaser.GameObjects.GameObject
  hearDrags(page)
  gesture({ x: 0 }, { x: FAR, over: page })
  expect(pressed).toEqual([])
  gesture({ x: 0, over: page }, { x: FAR, over: page })
  expect(pressed).toEqual([page])
})
