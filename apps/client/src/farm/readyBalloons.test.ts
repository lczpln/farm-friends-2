import { MAP_ID, WORKBENCH_FRAME } from '@ff2/shared'
import { beforeEach, expect, it, vi } from 'vitest'
import { Monjolo } from './Monjolo'
import { Nursery } from './Nursery'
import { Oven } from './Oven'
import { Workbench } from './Workbench'

const { balloon } = vi.hoisted(() => {
  const balloon = {
    item: undefined as string | undefined,
    isAside: false,
    show(item: string | undefined, aside: boolean) {
      balloon.item = item
      balloon.isAside = aside
    },
    isTappedAt: () => balloon.item !== undefined && !balloon.isAside,
  }
  return { balloon }
})
const bar = vi.hoisted(() => {
  const bar = {
    visible: false,
    setDepth: () => bar,
    setPosition: () => bar,
    setProgress: () => bar,
    setVisible: (visible: boolean) => ((bar.visible = visible), bar),
  }
  return bar
})
vi.mock('phaser', () => ({ default: {} }))
vi.mock('../ui/RecipeBook', () => ({}))
vi.mock('../ui/MachineBook', () => ({}))
vi.mock('../world/ItemBalloon', () => ({
  ItemBalloon: vi.fn(function () {
    return balloon
  }),
}))
vi.mock('../ui/kit/FramedProgressBar', () => ({
  FramedProgressBar: vi.fn(function () {
    return bar
  }),
}))
vi.mock('./QueueList', () => ({ QueueList: vi.fn() }))

const READY_AT = 100
const PIECE_ID = 7
const TIMES = { startedAt: 0, readyAt: READY_AT }
const MUDA = { ...TIMES, sapling: 'muda-laranjeira' }
const DISHES = [{ ...TIMES, product: 'broa-de-milho' }]

type Parts = { scene: unknown; session: unknown; ui: unknown; image: unknown }

const PLACES = {
  mill: {
    frame: 'monjolo_consertado',
    doc: { mill: { ...TIMES, quality: 0 } },
    make: ({ scene, session, ui, image }: Parts) =>
      new Monjolo(
        ...([scene, session, ui, {}, image, PIECE_ID, () => TIMES] as never as ConstructorParameters<typeof Monjolo>),
      ),
  },
  nursery: {
    frame: 'viveiro_consertado',
    doc: { nursery: MUDA },
    make: ({ scene, session, ui, image }: Parts) =>
      new Nursery(
        ...([scene, session, ui, {}, image, PIECE_ID, () => MUDA, () => {}] as never as ConstructorParameters<
          typeof Nursery
        >),
      ),
  },
  workbench: {
    frame: WORKBENCH_FRAME,
    doc: {
      bench: { ...TIMES, machine: 'moedor' },
      layout: { placed: [{ map: MAP_ID.farm, frame: WORKBENCH_FRAME }] },
      builds: [],
    },
    make: ({ scene, session, ui, image }: Parts) =>
      new Workbench(
        ...([scene, session, ui, {}, image, PIECE_ID, () => TIMES] as never as ConstructorParameters<typeof Workbench>),
      ),
  },
  oven: {
    frame: 'forno_consertado',
    doc: { cooking: { oven: { level: 1, dishes: DISHES }, stove: { level: 1, dishes: [] } } },
    make: ({ scene, session, ui, image }: Parts) =>
      new Oven(
        ...([
          { scene, session, ui, space: {}, feedback: { on: () => {} } },
          image,
          PIECE_ID,
          { carryLights: () => () => {} },
          () => DISHES,
        ] as never as ConstructorParameters<typeof Oven>),
      ),
  },
}

/** A place with something that is ready at READY_AT, on the screen of its owner or of a visitor. */
function seenBy(who: 'owner' | 'visitor', { frame, doc, make }: (typeof PLACES)[keyof typeof PLACES]) {
  let now = 0
  const canWork = who === 'owner'
  const picture: Record<string, unknown> = { active: true, name: frame, frame: { name: frame }, x: 0, y: 0, depth: 0 }
  for (const method of ['setFrame', 'setFlipX', 'setDepth', 'setPosition', 'setVisible'])
    picture[method] = () => picture
  const scene = {
    add: { image: () => picture },
    time: { now: 0 },
    cameras: { main: { worldView: { contains: () => false, centerX: 0, centerY: 0 } } },
  }
  const store = { doc: { ...(canWork && doc) }, now: () => now }
  const session = { canWork, on: () => {}, store }
  const ui = { audio: { load: () => {}, play: () => {}, levelLoop: () => undefined }, bag: { isOpen: false } }
  const place = make({ scene, session, ui, image: picture })
  return (time: number, selectedPiece?: number) => {
    now = time
    place.update(false, selectedPiece)
    return { bar: bar.visible, balloon: balloon.isTappedAt(), tap: place.isReadyAt(0, 0) }
  }
}

beforeEach(() => {
  vi.stubGlobal('window', {})
  balloon.show(undefined, false)
  bar.visible = false
})

it.each(Object.entries(PLACES))(
  'shows the %s at work to everyone, but the balloon over what is ready only to its owner',
  (_name, place) => {
    const owner = seenBy('owner', place)
    expect(owner(READY_AT - 1)).toEqual({ bar: true, balloon: false, tap: false })
    expect(owner(READY_AT)).toEqual({ bar: false, balloon: true, tap: true })
    expect(owner(READY_AT, PIECE_ID).balloon).toBe(false)

    const visitor = seenBy('visitor', place)
    expect(visitor(READY_AT - 1).bar).toBe(true)
    expect(visitor(READY_AT)).toEqual({ bar: false, balloon: false, tap: false })
  },
)
