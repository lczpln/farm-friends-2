import { EventEmitter } from 'node:events'
import { SOCIAL_MSG } from '@ff2/shared'
import type Phaser from 'phaser'
import { expect, it, vi } from 'vitest'
import { SOUND } from '../constants/audio'
import { FRIENDS_ICON, FRIENDS_TEXT } from '../constants/friends'
import { GIFT_ICON, GIFT_TEXT } from '../constants/gifts'
import { HUD_ARRIVED } from '../constants/hud'
import { LUCK_ICON } from '../constants/luck'
import { bufferGifts, listenForFriends } from './FriendNotices'
import type { ListenableRoom } from './onRoomMessage'

function setup() {
  const messages = new EventEmitter()
  const events = new EventEmitter()
  const room = { onMessage: messages.on.bind(messages) } as unknown as ListenableRoom
  const scene = {
    events,
    game: { registry: { get: () => ({ refresh: vi.fn() }) } },
  } as unknown as Phaser.Scene
  const notify = vi.fn()
  const play = vi.fn()
  bufferGifts(room)
  messages.emit(SOCIAL_MSG.giftsWaiting, { count: 1 })
  listenForFriends(scene, room, notify, play)
  return { events, messages, notify, play }
}

it('keeps gift notices and sounds until the HUD arrives, then handles live gifts directly', () => {
  const { events, messages, notify, play } = setup()
  messages.emit(SOCIAL_MSG.giftReceived, { name: 'Rosa' })
  expect(notify).not.toHaveBeenCalled()
  expect(play).not.toHaveBeenCalled()

  events.emit(HUD_ARRIVED)
  expect(notify.mock.calls).toEqual([
    [GIFT_TEXT.waiting(1), GIFT_ICON.gift],
    [GIFT_TEXT.received('Rosa'), GIFT_ICON.gift],
  ])
  expect(play.mock.calls).toEqual([[SOUND.notification], [SOUND.notification]])

  events.emit(HUD_ARRIVED)
  messages.emit(SOCIAL_MSG.giftReceived, { name: 'Lia' })
  expect(notify).toHaveBeenCalledTimes(3)
  expect(notify).toHaveBeenLastCalledWith(GIFT_TEXT.received('Lia'), GIFT_ICON.gift)
  expect(play).toHaveBeenCalledTimes(3)
})

it('does not release the old room’s queue on a restarted scene', () => {
  const { events, notify, play } = setup()
  events.emit('shutdown')
  events.emit(HUD_ARRIVED)
  expect(notify).not.toHaveBeenCalled()
  expect(play).not.toHaveBeenCalled()
})

it('says who knocks on the door and who threw good luck powder, each with its sound', () => {
  const { messages, notify, play } = setup()
  messages.emit(SOCIAL_MSG.doorKnock, { name: 'Rosa' })
  messages.emit(SOCIAL_MSG.luckThrown, { name: 'Ana' })
  expect(notify.mock.calls).toEqual([
    [FRIENDS_TEXT.knocks('Rosa'), FRIENDS_ICON.door],
    ['Ana jogou pozinho de boa sorte na sua horta!', LUCK_ICON],
  ])
  expect(play.mock.calls).toEqual([[SOUND.notification], [SOUND.notification]])
})
