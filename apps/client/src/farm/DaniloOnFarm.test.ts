import { DANILO_LINES, FARM_MSG, type DaniloSaidMessage } from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type Phaser from 'phaser'
import { expect, it, vi } from 'vitest'
import { DaniloOnFarm } from './DaniloOnFarm'

const { handlers, showNote } = vi.hoisted(() => ({
  handlers: new Map<string, (message: unknown) => void>(),
  showNote: vi.fn(),
}))
vi.mock('../net/onRoomMessage', () => ({
  onRoomMessage: (_room: unknown, type: string, handler: (message: unknown) => void) => handlers.set(type, handler),
}))
vi.mock('./PinnedNote', () => ({
  PinnedNote: class {
    isOpen = false
    show = showNote
    owns = () => false
  },
}))
vi.mock('../debug/debugFlags', () => ({ RECEIPT_PREVIEW: null }))
vi.mock('../npcs/NpcFigure', () => ({}))
vi.mock('./DaniloLantern', () => ({}))
vi.mock('./BoxToSack', () => ({}))

it('says each line in turn, and the payout note waits until the last one is tapped closed (#657)', () => {
  const speech = { isOpen: false, sayInTurn: vi.fn() }
  const parts = {
    speech,
    play: vi.fn(),
    pay: vi.fn(),
    payout: () => ({ day: 1, reis: 10, items: [], seen: false }),
  } as unknown as ConstructorParameters<typeof DaniloOnFarm>[2]
  const scene = { scene: { isActive: () => true } } as unknown as Phaser.Scene
  // He has already left the farm, so only his open lines hold the note back.
  const danilo = new DaniloOnFarm(scene, { state: {} } as Room, parts)
  danilo.allowNotes()
  handlers.get(FARM_MSG.danilo)!({ line: 'empty' } as DaniloSaidMessage)
  expect(speech.sayInTurn).toHaveBeenCalledExactlyOnceWith({ npc: 'danilo', words: DANILO_LINES.empty })
  speech.isOpen = true
  danilo.update()
  expect(showNote).not.toHaveBeenCalled()
  speech.isOpen = false
  danilo.update()
  expect(showNote).toHaveBeenCalledOnce()
})

it('tells on one note who took and who helped while the owner was away, and says when it was read', () => {
  showNote.mockClear()
  const readThefts = vi.fn()
  const losses = [{ name: 'Bia', itemId: 'cenoura', qty: 2 }]
  const luck = [{ name: 'Ana', qty: 3 }]
  let outdoors = false
  const parts = {
    speech: { isOpen: false },
    payout: () => null,
    theftLines: () => losses,
    luckLines: () => luck,
    isOutdoors: () => outdoors,
    readThefts,
  } as unknown as ConstructorParameters<typeof DaniloOnFarm>[2]
  const danilo = new DaniloOnFarm({} as Phaser.Scene, { state: {} } as Room, parts)
  danilo.allowNotes()
  danilo.update()
  expect(showNote, 'it waits while the owner is inside a building').not.toHaveBeenCalled()
  outdoors = true
  danilo.update()
  expect(showNote).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ news: { losses, luck } }),
    expect.any(Function),
  )
  expect(readThefts).not.toHaveBeenCalled()
  showNote.mock.lastCall![1]()
  expect(readThefts).toHaveBeenCalledOnce()
})
