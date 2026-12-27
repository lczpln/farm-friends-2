import { DANCE, VILLAGE_MSG, type NpcSaidReply, type PlayerDoc } from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type Phaser from 'phaser'
import { expect, it, vi } from 'vitest'
import { NPC_TOO_FAR_LINE } from '../constants/village'
import type { Toast } from '../ui/kit/Toast'
import { NpcTalk } from './NpcTalk'

const { handlers, say } = vi.hoisted(() => ({
  handlers: new Map<string, (message: unknown) => void>(),
  say: vi.fn<(lines: readonly string[], onDone: () => void) => void>(),
}))
vi.mock('../net/onRoomMessage', () => ({
  onRoomMessage: (_room: unknown, type: string, handler: (message: unknown) => void) => handlers.set(type, handler),
}))
vi.mock('../ui/speechBox', () => ({
  openSpeechBox: () => ({ showSpeaker: vi.fn(), say, owns: () => false, container: { destroy: vi.fn() } }),
}))

const PREDICTION = 'Amanhã chove.'

it.each<[string, Partial<NpcSaidReply>, string]>([
  ['calls the farmer closer when they walked off', { line: 'far' }, NPC_TOO_FAR_LINE],
  ['tells the forecast', { line: 0, prediction: PREDICTION }, PREDICTION],
])('an NPC %s in the box, which stays until tapped closed (#657)', (_case, reply, line) => {
  const scene = { scene: { isActive: () => true } } as unknown as Phaser.Scene
  const talk = new NpcTalk(
    scene,
    {} as Room,
    {} as Toast,
    vi.fn(),
    () => 'homem',
    () => 0,
    vi.fn(),
    vi.fn(),
  )
  handlers.get(VILLAGE_MSG.said)!({ npc: 'cedinho', ...reply })
  expect(say.mock.lastCall![0]).toEqual([line])
  expect(talk.saying).toBe(line)
  say.mock.lastCall![1]()
  expect(talk.isOpen).toBe(false)
})

it('lets the real uncle tell all five pages in one box before revealing the steps', () => {
  const show = vi.fn()
  const update = vi.fn(() => show)
  const doc = { story: { seen: [DANCE.note, DANCE.heard] } } as PlayerDoc
  const scene = { scene: { isActive: () => true } } as unknown as Phaser.Scene
  const talk = new NpcTalk(
    scene,
    {} as Room,
    {} as Toast,
    vi.fn(),
    () => 'mulher',
    () => 0,
    vi.fn(),
    update,
  )
  handlers.get(VILLAGE_MSG.said)!({ npc: 'cedinho', line: 0, cedinhoRehearsal: true, doc })
  expect(update).toHaveBeenCalledExactlyOnceWith(doc)
  expect(talk.speaking).toBe('cedinho')
  expect(say.mock.lastCall![0]).toEqual(DANCE.lines)
  expect(talk.saying).toContain('botinas dele no coreto... e o danado')
  expect(talk.saying).toContain('à esquerda da escada')
  expect(show).not.toHaveBeenCalled()
  say.mock.lastCall![1]()
  expect(talk.isOpen).toBe(false)
  expect(show).toHaveBeenCalledOnce()
})
