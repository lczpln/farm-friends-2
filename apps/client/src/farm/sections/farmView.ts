import {
  parseFarmLayout,
  parseRepairsView,
  repairsView,
  type FarmLayout,
  type FarmRoomView,
  type FarmerView,
  type RepairsView,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type { FarmMap } from './FarmMap'

type Playing = Pick<FarmMap, 'room' | 'session'>

/** The farm as its room shows it, to its owner and to who visits. */
export type FarmRoomState = FarmRoomView & { farmers: Map<string, FarmerView> }

export const layoutInRoom = (room: Room): FarmLayout =>
  parseFarmLayout((room.state as Partial<FarmRoomView> | undefined)?.layout)

/** The farm's layout (#257): the owner's from their doc, a visitor's from the room the owner keeps. */
export function layoutOf({ room, session }: Playing): FarmLayout {
  return session.canWork || !room ? session.store.doc.layout : layoutInRoom(room)
}

/** The farm's repairs (#272): the owner's from the doc, a visitor's from the room. */
export function repairsOf({ room, session }: Playing): RepairsView {
  const { store } = session
  if (session.canWork) return repairsView(store.doc, store.now())
  return parseRepairsView((room?.state as Partial<FarmRoomView> | undefined)?.repairs)
}

/** Whether somebody besides the player is on the farm: it is not rearranged meanwhile. */
export const hasCompany = ({ room }: Pick<Playing, 'room'>): boolean =>
  ((room?.state as Partial<FarmRoomState> | undefined)?.farmers?.size ?? 0) > 1
