import { CloseCode, type Room } from '@colyseus/sdk'
import { FARM_CLOSE } from '@ff2/shared'
import { CONNECTION_TEXT } from '../constants/net'
import type { Toast } from '../ui/kit/Toast'

/**
 * Tells the player how the farm room's connection is doing, on the scene's toast. A drop keeps the farm on screen
 * while Colyseus reconnects to the same seat ("Reconectando..." until it is back); only a seat lost for good calls
 * `onLost` (the scene loads the farm again). A seat replaced by another tab stays closed, so two tabs never take the
 * farm from each other in turn.
 */
export class ConnectionWatch {
  private dropped = false

  constructor(room: Room, toast: Toast, onLost: () => void) {
    room.onDrop(() => {
      this.dropped = true
      toast.hold(CONNECTION_TEXT.reconnecting)
    })
    room.onReconnect(() => {
      this.dropped = false
      toast.hide()
    })
    room.onLeave((code) => {
      this.dropped = false
      // Our own leave (the scene closing) says nothing.
      if (code === CloseCode.CONSENTED) return
      if (code === FARM_CLOSE.replaced) {
        toast.hold(CONNECTION_TEXT.replaced)
        return
      }
      toast.hold(CONNECTION_TEXT.failed)
      onLost()
    })
  }

  /** The connection is down and Colyseus is trying again. */
  get reconnecting(): boolean {
    return this.dropped
  }
}
