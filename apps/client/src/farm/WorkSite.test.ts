import { BUILD_ID, FARM_PIECE, type Build, type GameMap } from '@ff2/shared'
import { beforeEach, expect, it, vi } from 'vitest'
import { WorkSite } from './WorkSite'

const { builders } = vi.hoisted(() => ({
  builders: [] as { job: Build; finish: (job: Build) => void; wait: (isWaiting: boolean) => void }[],
}))
vi.mock('phaser', () => ({ default: {} }))
vi.mock('./Builder', () => ({
  Builder: class {
    gone = false
    leaving = false
    busy = false
    finish = vi.fn(() => (this.busy = true))
    wait = vi.fn()
    update = vi.fn()
    showName = vi.fn()
    showWords = vi.fn()
    destroy = () => (this.gone = true)
    constructor(
      _parts: unknown,
      public job: Build,
    ) {
      builders.push(this)
    }
  },
}))
vi.mock('../npcs/NpcFigure', () => ({}))
vi.mock('../net/onRoomMessage', () => ({ onRoomMessage: () => vi.fn() }))
vi.mock('../ui/PaperTag', () => ({
  PaperTag: class {
    placeFoot = vi.fn()
    setAlpha = vi.fn()
    destroy = vi.fn()
  },
}))
vi.mock('../ui/repair/RepairSeal', () => ({}))
vi.mock('../ui/kit/FramedProgressBar', () => ({
  FramedProgressBar: class {
    setDepth = () => this
    setVisible = vi.fn()
    setAlpha = vi.fn()
    setProgress = vi.fn()
  },
}))

/** A weekday at noon in Brasília, while Tio works. */
const NOON = Date.UTC(2027, 0, 4, 15)
const SHOW_MS = 4000
const jobOf = (what: Build['what'], startedAt: number, readyAt: number): Build => ({
  id: startedAt,
  what,
  startedAt,
  readyAt,
  place: { x: startedAt, y: 9 },
  helpers: [],
  helperNames: ['Bia'],
})
const COOP = jobOf(BUILD_ID.coop4, 1, NOON - 1)
const BENCH = jobOf(BUILD_ID.workbench, 2, NOON + 1000)

/** The farm as its owner comes home to these finished works and this one under way. */
function comeHome(deliveries: Build[], live: Build | null) {
  const walker = { lookAt: vi.fn(), recentre: vi.fn() }
  const parts = {
    scene: {
      events: { once: vi.fn() },
      input: { on: vi.fn(), off: vi.fn() },
      cameras: { main: { width: 360, height: 640, zoom: 1, zoomTo: vi.fn() } },
      textures: { getFrame: () => null },
    },
    room: { state: { job: live ? JSON.stringify(live) : '' } },
    map: { pieces: [{ piece: FARM_PIECE.house, position: { x: 0, y: 0 } }] } as unknown as GameMap,
    walker: () => walker,
    ready: () => true,
    deliveries: () => deliveries,
    now: () => NOON,
    npcNames: () => ({}),
    closeBubbles: vi.fn(),
    lastBlow: vi.fn(),
    blowOver: vi.fn(),
    reveal: vi.fn(() => deliveries.shift()),
    say: vi.fn(),
  }
  const site = new WorkSite(parts as unknown as ConstructorParameters<typeof WorkSite>[0])
  site.sync([])
  return { site, parts, walker, works: () => site.sites.map(({ what }) => what) }
}

beforeEach(() => void builders.splice(0))

it('shows a finished work without Tio Cedinho while he is at another one, and both as works until then', () => {
  const { site, parts, walker, works } = comeHome([COOP], BENCH)
  expect(works()).toEqual([COOP.what, BENCH.what])
  site.update(16, true)
  expect(site.busy).toBe(true)
  expect(works()).toEqual([COOP.what, BENCH.what])

  site.update(700, true)
  expect(parts.lastBlow).toHaveBeenCalledExactlyOnceWith(COOP)
  expect(parts.reveal).toHaveBeenCalledExactlyOnceWith(COOP)
  expect(works()).toEqual([BENCH.what])
  // His farewell is not said by somebody who stays; who helped is still thanked.
  expect(parts.say.mock.calls).toEqual([['Valeu pela mãozinha, Bia!']])

  site.update(SHOW_MS, true)
  site.update(16, true)
  expect(site.busy).toBe(false)
  expect(walker.recentre).toHaveBeenCalledOnce()
  expect(builders.map(({ job }) => job)).toEqual([BENCH])
  expect(builders[0]!.finish).not.toHaveBeenCalled()
})

it('leaves the show to Tio Cedinho when he has nothing else to do, the next finished work still under its scaffold', () => {
  const next = { ...BENCH, readyAt: NOON - 1 }
  const { site, works } = comeHome([COOP, next], null)
  site.update(16, true)
  expect(builders).toHaveLength(1)
  expect(builders[0]!.finish).toHaveBeenCalledExactlyOnceWith(COOP)
  expect(works()).toContain(next.what)
})

it('stands finished for the whole show when its next size is already ordered, then dust covers the new scaffold', () => {
  const bigger = { ...BENCH, what: BUILD_ID.coop8, place: COOP.place }
  const { site, parts, walker } = comeHome([COOP], bigger)
  site.update(16, true)
  site.update(700, true)
  expect(site.revealed).toEqual(COOP)
  expect(builders[0]!.wait).toHaveBeenLastCalledWith(true)
  site.update(SHOW_MS, true)
  site.update(250, true)
  // He swung, and the dust of the blow hides the coop before the scaffold takes its place.
  expect(builders[0]!.wait).toHaveBeenLastCalledWith(false)
  expect(parts.blowOver).toHaveBeenCalledExactlyOnceWith(bigger)
  expect(site.revealed).toEqual(COOP)
  site.update(300, true)
  expect(site.revealed).toBeUndefined()
  expect(walker.recentre).not.toHaveBeenCalled()
  site.update(400, true)
  expect(walker.recentre).toHaveBeenCalledOnce()
  expect(site.busy).toBe(false)
})
