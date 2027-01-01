import { DANCE, FARM_MSG, rehearsalSpot, type PlayerDoc } from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type Phaser from 'phaser'
import { expect, it, vi } from 'vitest'
import type { Toast } from '../ui/kit/Toast'
import { GateInvitation } from './GateInvitation'

vi.mock('phaser', () => ({ default: {} }))
const destroy = vi.hoisted(() => vi.fn())
vi.mock('../ui/icons', () => ({
  addIcon: () => {
    const chain = vi.fn().mockReturnThis()
    return { destroy, setDisplaySize: chain, setAngle: chain, setDepth: chain }
  },
}))

it('requires stopping at the note, respects other notices and waits for the room before opening', () => {
  const entrance = { x: 12, y: 33 }
  const foot = rehearsalSpot(entrance)
  const send = vi.fn()
  const room = { send, connection: { isOpen: true } } as unknown as Room
  const clock = { now: 1000 }
  const doc = { energy: {}, story: { seen: [] } } as unknown as PlayerDoc
  const play = vi.fn()
  const note = new GateInvitation({ time: clock } as unknown as Phaser.Scene, entrance, room, doc, play)
  const quiet = { shownText: null } as Toast
  note.update(entrance, quiet)
  note.update(foot, { shownText: 'Bolsa cheia' } as Toast)
  expect(send).not.toHaveBeenCalled()
  note.update(foot, quiet)
  clock.now += 300
  note.update(foot, quiet)
  expect(send).toHaveBeenCalledExactlyOnceWith(FARM_MSG.readInvitation, {})
  expect(note.isOpen).toBe(false)
  expect(doc.story.seen).toEqual([])
  expect(play).not.toHaveBeenCalled()
})

it('removes all three prints and the envelope when another session has already read it', () => {
  const doc = { energy: {}, story: { seen: [] } } as unknown as PlayerDoc
  const entrance = { x: 12, y: 33 }
  const note = new GateInvitation({} as Phaser.Scene, entrance, {} as Room, doc, vi.fn())
  doc.story.seen.push(DANCE.note)
  for (let frame = 0; frame < 2; frame++) {
    note.update(entrance, { shownText: null } as Toast)
  }
  expect(destroy).toHaveBeenCalledTimes(4)
  expect(note.isOpen).toBe(false)
})
