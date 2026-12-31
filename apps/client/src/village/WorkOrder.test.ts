import type { Room } from '@colyseus/sdk'
import {
  addItem,
  BUILD_ID,
  CARPENTRY_LINES,
  createPlayerDoc,
  defaultStarterLook,
  FARM_REFUSAL,
  MAP_ID,
  PLACED_BUILDS,
  PLACEMENT_REFUSAL,
  REPAIR_REFUSAL,
  VILLAGE_MSG,
  type BuildResultReply,
} from '@ff2/shared'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { WorkOrder, type WorkOrderParts } from './WorkOrder'

vi.mock('phaser', () => ({ default: {} }))
vi.mock('../edit/PlaceWork', () => ({ PlaceWork: class {}, PLACE_WORK_SOUNDS: [] }))
vi.mock('../farm/FarmPicture', () => ({ FarmPicture: class {} }))
vi.mock('../mapViewer/openMapViewer', () => ({ openMapViewer: vi.fn() }))

const CELL = { x: 10, y: 20 }
const UPGRADE = BUILD_ID.coop8

/** Beside Tio with a coop for four, able to pay for the next. */
function setUp() {
  const doc = createPlayerDoc({
    id: 'owner',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sol', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: MAP_ID.farm, x: 1, y: 1 },
    now: 0,
  })
  const { nivel, reis, materials } = PLACED_BUILDS[UPGRADE]
  for (const [id, qty] of Object.entries(materials)) for (let i = 0; i < qty; i += 50) addItem(doc.inventory, id, 50)
  doc.progress.level = nivel
  doc.wallet.reis = reis
  doc.coop.size = 4
  let answer: (reply: BuildResultReply) => void = () => {}
  const sent = vi.fn()
  const parts = {
    room: {
      connection: { isOpen: true },
      onMessage: (type: string, hear: typeof answer) => type === VILLAGE_MSG.buildResult && (answer = hear),
      send: sent,
    } as unknown as Room,
    store: { doc, changed: vi.fn() },
    bag: { awaitTrade: vi.fn(), buttonCentre: vi.fn(), tradeRefused: vi.fn(), refresh: vi.fn() },
    audio: { play: vi.fn() },
    talk: { say: vi.fn() },
    notice: { show: vi.fn() },
    isConnectionDown: () => false,
    closeSheet: vi.fn(),
    keepTio: vi.fn(),
    takeJob: vi.fn(),
  }
  const order = new WorkOrder(parts as unknown as WorkOrderParts)
  const reply = (result: Partial<BuildResultReply>) => answer({ what: UPGRADE, doc, serverTime: 0, ...result })
  return { order, parts, sent, reply }
}

describe('a work ordered from Tio Cedinho', () => {
  let t: ReturnType<typeof setUp>
  beforeEach(() => {
    t = setUp()
  })

  it('takes what grows where it stands right there, and is paid into its cell', () => {
    t.order.start(UPGRADE, CELL)
    expect(t.order.isShowingFarm).toBe(false)
    expect(t.sent).toHaveBeenCalledWith(VILLAGE_MSG.orderBuild, { what: UPGRADE, position: null })
    t.reply({ line: 1 })
    const { reis } = PLACED_BUILDS[UPGRADE]
    expect(t.parts.keepTio).toHaveBeenCalled()
    expect(t.parts.takeJob).toHaveBeenCalledWith(expect.objectContaining({ reis }), CELL, 1)
  })

  it.each([
    // The server says it with the same word as a piece under work: it is about Tio, never about the spot.
    [FARM_REFUSAL.workBusy, CARPENTRY_LINES.refusals[REPAIR_REFUSAL.busy]],
    [PLACEMENT_REFUSAL.occupied, CARPENTRY_LINES.noRoom.coop],
    [FARM_REFUSAL.notEnoughItems, CARPENTRY_LINES.materials],
  ])('says why it was refused: %s', (refusal, line) => {
    t.order.start(UPGRADE, CELL)
    t.reply({ refusal })
    expect(t.parts.talk.say).toHaveBeenCalledWith('cedinho', line)
    expect(t.parts.takeJob).not.toHaveBeenCalled()
    expect(t.order.isBusy).toBe(false)
  })
})
