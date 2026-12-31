import { DANCE, VILLAGE_MSG, type NpcSaidReply, type PlayerDoc } from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type Phaser from 'phaser'
import { expect, it, vi } from 'vitest'
import { NPC_TOO_FAR_LINE } from '../constants/village'
import type { NpcSpeech, NpcWords } from '../npcs/NpcSpeech'
import type { Toast } from '../ui/kit/Toast'
import { NpcTalk } from './NpcTalk'

const { handlers } = vi.hoisted(() => ({ handlers: new Map<string, (message: unknown) => void>() }))
vi.mock('../net/onRoomMessage', () => ({
  onRoomMessage: (_room: unknown, type: string, handler: (message: unknown) => void) => handlers.set(type, handler),
}))

const say = vi.fn<(words: NpcWords) => object>(() => ({}))
const speech = { isOpen: false, say } as unknown as NpcSpeech

const PREDICTION = 'Amanhã chove.'

it.each<[string, Partial<NpcSaidReply>, string]>([
  ['calls the farmer closer when they walked off', { line: 'far' }, NPC_TOO_FAR_LINE],
  ['tells the forecast', { line: 0, prediction: PREDICTION }, PREDICTION],
])('an NPC %s in their speech box', (_case, reply, line) => {
  const scene = { scene: { isActive: () => true } } as unknown as Phaser.Scene
  new NpcTalk(scene, {} as Room, {} as Toast, vi.fn(), speech, vi.fn(), vi.fn())
  handlers.get(VILLAGE_MSG.said)!({ npc: 'cedinho', ...reply })
  expect(say.mock.lastCall![0]).toMatchObject({ npc: 'cedinho', words: line })
})

it('lets the real uncle tell all five pages in one box before revealing the steps', () => {
  const show = vi.fn()
  const update = vi.fn(() => show)
  const doc = { story: { seen: [DANCE.note, DANCE.heard] } } as PlayerDoc
  const scene = { scene: { isActive: () => true } } as unknown as Phaser.Scene
  new NpcTalk(scene, {} as Room, {} as Toast, vi.fn(), speech, vi.fn(), update)
  handlers.get(VILLAGE_MSG.said)!({ npc: 'cedinho', line: 0, cedinhoRehearsal: true, doc })
  expect(update).toHaveBeenCalledExactlyOnceWith(doc)
  const { npc, words, onDone } = say.mock.lastCall![0]
  expect(npc).toBe('cedinho')
  expect(words).toEqual(DANCE.lines)
  expect(DANCE.lines.join(' ')).toContain('botinas dele no coreto... e o danado')
  expect(DANCE.lines.join(' ')).toContain('à esquerda da escada')
  expect(show).not.toHaveBeenCalled()
  onDone!()
  expect(show).toHaveBeenCalledOnce()
})
