import { FARM_MSG, type DocMessage } from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import { JOIN_DOC_TIMEOUT_MS } from '../constants/net'
import { onRoomMessage } from './onRoomMessage'

/** The slice of a Colyseus room needed to race a load step against `onLeave` and a timeout. */
export type LeaveableRoom = Pick<Room, 'onLeave'>

/**
 * Races an initial room-loading wait against `room.onLeave` and a timeout (`JOIN_DOC_TIMEOUT_MS`).
 * `start` receives `resolve` and returns an optional cleanup callback that always runs once settled (whether
 * `resolve` won, the room left, or the timeout expired), so no message or state listeners stay registered.
 */
export function raceRoomLoad<T>(
  room: LeaveableRoom,
  start: (resolve: (value: T) => void) => (() => void) | void,
  timeoutMs = JOIN_DOC_TIMEOUT_MS,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let settled = false
    let cleanup: (() => void) | void

    const finish = (outcome: () => void) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      room.onLeave.remove(onLeave)
      const stop = cleanup
      cleanup = undefined
      stop?.()
      outcome()
    }

    const onLeave = (code: number) => {
      finish(() => reject(new Error(`room left while loading (code ${code})`)))
    }

    const timer = setTimeout(() => {
      finish(() => reject(new Error(`timed out waiting for room after ${timeoutMs} ms`)))
    }, timeoutMs)

    room.onLeave(onLeave)
    cleanup = start((value) => finish(() => resolve(value)))
    if (settled) {
      const stop = cleanup
      cleanup = undefined
      stop?.()
    }
  })
}

/**
 * Waits for the initial `FARM_MSG.doc` on a newly joined room, removing the handler once resolved and rejecting if
 * the room leaves or does not answer within `timeoutMs`.
 */
export function waitForDoc(
  room: Pick<Room, 'onMessage' | 'onLeave'>,
  timeoutMs = JOIN_DOC_TIMEOUT_MS,
): Promise<DocMessage> {
  return raceRoomLoad<DocMessage>(room, (resolve) => onRoomMessage<DocMessage>(room, FARM_MSG.doc, resolve), timeoutMs)
}
