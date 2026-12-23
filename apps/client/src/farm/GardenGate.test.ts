import { CollisionGrid, fenceLines, type GardenSize } from '@ff2/shared'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GARDEN_GATE } from '../constants/gardenGate'
import { GardenGate, type GardenGateParts } from './GardenGate'

vi.mock('phaser', () => ({
  default: {
    Input: { Events: { GAMEOBJECT_POINTER_UP: 'pointerup' }, Keyboard: { Events: { ANY_KEY_DOWN: 'keydown' } } },
    Scenes: { Events: { SHUTDOWN: 'shutdown' } },
    TintModes: { FILL: 1 },
  },
}))
vi.mock('../ui/icons', () => ({ iconFrame: () => 0 }))

/** The fence closes when the test says so: its own motion is not what these check. */
const fence = vi.hoisted(() => ({ close: () => {}, shownAt: [] as unknown[] }))
vi.mock('./GardenFence', () => ({
  GardenFence: class {
    sign = {}
    signPiece = { id: 1, position: { x: 0, y: 0 } }
    constructor(
      _scene: unknown,
      _origin: unknown,
      _shadows: unknown,
      public garden: GardenSize,
    ) {}
    grow(to: GardenSize, _startMs: number, closed: () => void) {
      this.garden = to
      fence.close = closed
    }
    showAt(size: GardenSize) {
      this.garden = size
      fence.shownAt.push(size)
    }
  },
}))

const ORIGIN = { u: 10, v: 10 }
const SMALL = { cols: 5, rows: 4 }
const GROWN = { cols: 5, rows: 5 }
/** Where the new row's fence lands. */
const IN_THE_WAY = { x: 13, y: fenceLines(ORIGIN, GROWN).v1 }

/** A visitor's gate (the show without the payment) on a scene whose clock the test moves. */
function visit() {
  let clock = 0
  let timers: { at: number; run: () => void }[] = []
  const chain = (): unknown =>
    new Proxy({}, { get: (_, key) => (key === 'then' ? undefined : (...args: unknown[]) => handle(key, args)) })
  let tap = () => {}
  const handle = (key: string | symbol, args: unknown[]) => {
    if (key === 'on') tap = args[1] as () => void
    return chain()
  }
  const scene = {
    add: { zone: chain, image: chain },
    scale: { width: 540, height: 960 },
    input: {},
    events: { once: vi.fn() },
    tweens: { add: vi.fn() },
    textures: { get: chain },
    time: {
      delayedCall: (ms: number, run: () => void) => {
        const timer = { at: clock + ms, run }
        timers.push(timer)
        return { remove: () => (timers = timers.filter((other) => other !== timer)) }
      },
    },
  }
  let land = () => {}
  const player = {
    position: { ...IN_THE_WAY },
    leapTo: vi.fn((_x: number, _y: number, _look: unknown, onLand: () => void) => (land = onLand)),
    endLeap: vi.fn(),
    placeAt: vi.fn((x: number, y: number) => Object.assign(player.position, { x, y })),
    face: vi.fn(),
  }
  let size: GardenSize = SMALL
  const gate = new GardenGate({
    scene,
    origin: ORIGIN,
    player,
    source: { size: () => size },
    collision: () => new CollisionGrid(40, 40),
    audio: { play: vi.fn() },
    panned: () => false,
    tappable: { add: vi.fn(), moved: vi.fn() },
    reblock: vi.fn(),
  } as unknown as GardenGateParts)
  return {
    gate,
    player,
    tap: () => tap(),
    land: () => land(),
    become: (next: GardenSize) => {
      size = next
      gate.update()
    },
    pass: (ms: number) => {
      clock += ms
      const due = timers.filter((timer) => timer.at <= clock)
      timers = timers.filter((timer) => timer.at > clock)
      for (const timer of due) timer.run()
    },
  }
}

describe('GardenGate show', () => {
  beforeEach(() => (fence.shownAt.length = 0))

  it('ignores a tap until every board landed, then ends on it', () => {
    const { gate, become, tap, pass } = visit()
    become(GROWN)
    tap()
    pass(GARDEN_GATE.hurryMs)
    expect(gate.busy).toBe(true)
    expect(fence.shownAt).toEqual([])
    fence.close()
    tap()
    pass(GARDEN_GATE.hurryMs)
    expect(gate.busy).toBe(false)
    expect(fence.shownAt).toEqual([GROWN])
  })

  it('carries the farmer from the moment the fence grows until they land', () => {
    const { gate, become, pass, land, player } = visit()
    expect(gate.movesFarmer).toBe(false)
    become(GROWN)
    expect(gate.movesFarmer).toBe(true)
    pass(0)
    expect(player.leapTo).toHaveBeenCalledOnce()
    expect(player.leapTo.mock.calls[0]![1]).toBeGreaterThan(IN_THE_WAY.y)
    expect(gate.movesFarmer).toBe(true)
    land()
    expect(gate.movesFarmer).toBe(false)
  })

  it('leaves the farmer where they stood when the growth is taken back', () => {
    const { gate, become, player } = visit()
    become(GROWN)
    become(SMALL)
    expect(gate.busy).toBe(false)
    expect(gate.movesFarmer).toBe(false)
    expect(player.position).toEqual(IN_THE_WAY)
    expect(fence.shownAt.at(-1)).toEqual(SMALL)
  })
})
