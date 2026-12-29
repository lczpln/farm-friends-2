import { energyAt, FARM_COMMAND, FARM_MSG, type DishId, type EatReply, type EatRequest } from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import { onRoomMessage } from '../net/onRoomMessage'
import { sendIfOpen } from '../net/sendIfOpen'
import type { PlayerStore } from '../state/PlayerStore'
import type { FarmSession } from './FarmSession'

/** Whole points of energy a meal gave; undefined when it was refused after all. */
type Swallowed = (gained: number | undefined) => void

/** Takes a dish out of the Bolsa for its energy, in the way the map plays the player's doc. */
export type Swallow = (dish: DishId, quality: number, done: Swallowed) => void

/** The energy a change to the doc brings, as the HUD counts it. */
function energyGained(store: PlayerStore, change: () => void): number {
  const before = energyAt(store.doc.energy, store.now())
  change()
  return Math.floor(store.doc.energy.current) - Math.floor(before)
}

/** On a map played through a session (any farm, the river): the prediction answers at once. */
export function swallowInSession(session: FarmSession): Swallow {
  return (product, quality, done) => {
    let isRefused = false
    const gained = energyGained(session.store, () => {
      isRefused = session.run({ type: FARM_COMMAND.comerFornada, product, quality }).refusal !== null
    })
    done(isRefused ? undefined : gained)
  }
}

/** On every other map: the room answers with the doc. */
export function swallowInRoom(room: Room, store: PlayerStore): Swallow {
  let waiting: Swallowed | undefined
  const answer = (gained: number | undefined) => {
    const done = waiting
    waiting = undefined
    done?.(gained)
  }
  onRoomMessage<EatReply>(room, FARM_MSG.eaten, ({ doc, refusal }) => {
    const gained = energyGained(store, () => Object.assign(store.doc, doc))
    // Whoever shows the meal holds the energy back before the bar hears of it.
    answer(refusal ? undefined : gained)
    store.changed()
  })
  // An answer lost with the connection never comes.
  room.onDrop(() => answer(undefined))
  return (product, quality, done) => {
    waiting = done
    if (!sendIfOpen(room, FARM_MSG.eat, { product, quality } satisfies EatRequest)) answer(undefined)
  }
}
