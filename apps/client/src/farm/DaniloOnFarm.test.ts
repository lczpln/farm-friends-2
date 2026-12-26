import { FARM_MSG, type DaniloSaidMessage } from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type Phaser from 'phaser'
import { expect, it, vi } from 'vitest'
import { DaniloOnFarm } from './DaniloOnFarm'

const { handlers, say, showNote } = vi.hoisted(() => ({
  handlers: new Map<string, (message: unknown) => void>(),
  say: vi.fn<(lines: readonly string[], onDone: () => void) => void>(),
  showNote: vi.fn(),
}))
vi.mock('../net/onRoomMessage', () => ({
  onRoomMessage: (_room: unknown, type: string, handler: (message: unknown) => void) => handlers.set(type, handler),
}))
vi.mock('../ui/speechBox', () => ({
  openSpeechBox: () => ({ showSpeaker: vi.fn(), say, owns: () => false, container: { destroy: vi.fn() } }),
}))
vi.mock('./PinnedNote', () => ({
  PinnedNote: class {
    isOpen = false
    show = showNote
    owns = () => false
  },
}))
vi.mock('../debug/debugFlags', () => ({ RECEIPT_PREVIEW: null }))
vi.mock('../net/RemoteFarmers', () => ({}))
vi.mock('../ui/PaperTag', () => ({}))
vi.mock('./DaniloLantern', () => ({}))
vi.mock('./BoxToSack', () => ({}))

it('keeps each line until it is tapped closed: the next line and the payout note wait (#657)', () => {
  const parts = {
    boxBottom: () => 0,
    play: vi.fn(),
    pay: vi.fn(),
    payout: () => ({ day: 1, reis: 10, items: [], seen: false }),
  } as unknown as ConstructorParameters<typeof DaniloOnFarm>[2]
  const scene = { scene: { isActive: () => true } } as unknown as Phaser.Scene
  // He has already left the farm, so only his open lines hold the note back.
  const danilo = new DaniloOnFarm(scene, { state: {} } as Room, parts)
  danilo.allowNotes()
  const hear = (said: DaniloSaidMessage) => handlers.get(FARM_MSG.danilo)!(said)
  const tapClosed = () => say.mock.lastCall![1]()

  hear({ line: 'empty' } as DaniloSaidMessage)
  hear({ line: 'letters' } as DaniloSaidMessage)
  danilo.update()
  expect(say).toHaveBeenCalledOnce()
  expect(showNote).not.toHaveBeenCalled()

  tapClosed()
  danilo.update()
  expect(say).toHaveBeenCalledTimes(2)
  expect(say.mock.lastCall![0]).not.toEqual(say.mock.calls[0]![0])
  expect(showNote).not.toHaveBeenCalled()

  tapClosed()
  danilo.update()
  expect(showNote).toHaveBeenCalledOnce()
})
