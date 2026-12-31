import type { CharacterLook, DocMessage } from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type Phaser from 'phaser'
import { RECONNECT_AFTER_MS } from '../../constants/net'
import { ClockSync } from '../../net/ClockSync'
import type { JoinedRoom } from '../../net/joinRoom'
import { reloadIfJoinRequiresEntry } from '../../net/outdatedClient'
import { ownFarmer } from '../../net/ownFarmer'
import { parseLook } from '../../net/parseLook'
import { waitForDoc } from '../../net/roomLoad'
import { GameClock } from '../../state/GameClock'
import type { MapLoading } from '../../ui/MapLoading'
import { sceneOfMap } from '../../world/travel'

/** A seat taken in a map's room: what the server said on coming in. */
export interface Seat {
  room: Room
  clock: GameClock
  sync: ClockSync
  /** The player's own doc. */
  doc: DocMessage
  /** Where they stand (tiles), and how they look. */
  x: number
  y: number
  look: CharacterLook
  /** What came with the seat itself (the trail's gates). */
  joined: JoinedRoom
}

export interface SeatParts {
  scene: Phaser.Scene
  loading: MapLoading
  join: () => Promise<JoinedRoom>
  /** The room is open: what must hear its first messages listens now, before anything awaits. */
  listen: (room: Room) => void
  /** Whether this load is still the one on screen. */
  isCurrent: () => boolean
  /** No seat this time: tries again, the loading hen still on. */
  retry: () => void
}

/** Gives a seat back that nobody will sit on. */
export function leaveSeat({ room, sync }: Pick<Seat, 'room' | 'sync'>): void {
  sync.stop()
  void room.leave()
}

/**
 * Takes the player's seat in a map's room, behind the loading hen. Undefined when there is none to build a map on: the
 * server says they are on another map (which opens instead), the load is no longer on screen, or the server is away
 * (it asks again by itself).
 */
export async function takeSeat(parts: SeatParts): Promise<Seat | undefined> {
  const { scene, loading, join, listen, isCurrent, retry } = parts
  let room: Room | undefined
  let sync: ClockSync | undefined
  try {
    const joined = await join()
    if (joined.onMap) {
      scene.scene.start(sceneOfMap(joined.onMap), { splash: loading.splash })
      return undefined
    }
    loading.reached('joined')
    room = joined.room
    listen(room)
    const clock = new GameClock()
    sync = new ClockSync(room, clock)
    const [me, doc] = await Promise.all([ownFarmer(room), waitForDoc(room)])
    const seat: Seat = { room, clock, sync, doc, x: me.x, y: me.y, look: parseLook(me.look), joined }
    if (isCurrent()) return seat
    leaveSeat(seat)
  } catch (error) {
    sync?.stop()
    void room?.leave()
    if (reloadIfJoinRequiresEntry(error, scene, loading)) return undefined
    console.error(`[${scene.scene.key}] could not join the room`, error)
    loading.offline()
    scene.time.delayedCall(RECONNECT_AFTER_MS, () => {
      loading.retrying()
      retry()
    })
  }
  return undefined
}
