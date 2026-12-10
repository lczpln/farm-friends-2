import { CloseCode, type Room } from '@colyseus/sdk'
import { FARM_CLOSE } from '@ff2/shared'
import type Phaser from 'phaser'
import { CONNECTION_TEXT } from '../constants/net'
import { CONNECTION_FEEL, VEIL } from '../constants/ui'
import type { Toast } from '../ui/kit/Toast'
import type { Veil } from '../ui/kit/Veil'
import type { TakenOverPanel } from '../ui/TakenOverPanel'

/** How the farm room's connection stands, as the player is shown it. */
export type ConnectionState = 'up' | 'reconnecting' | 'replaced'

/** What the watch shows the connection on. */
export interface ConnectionViews {
  toast: Toast
  veil: Veil
  takenOver: TakenOverPanel
}

/**
 * Shows the player how the farm room's connection is doing, and says when the world cannot be played. A drop keeps
 * the farm on screen under a light veil while Colyseus reconnects to the same seat ("Reconectando" with counting
 * dots, then "Conectado" for a moment); only a seat lost for good calls `onLost` (the scene loads the farm again).
 * A seat replaced by another tab stays closed behind a modal that offers to play here instead.
 */
export class ConnectionWatch {
  private current: ConnectionState = 'up'
  private dots: Phaser.Time.TimerEvent | undefined
  private dotCount = 0

  constructor(
    private readonly scene: Phaser.Scene,
    room: Room,
    private readonly views: ConnectionViews,
    onLost: () => void,
  ) {
    room.onDrop(() => this.onDrop())
    room.onReconnect(() => this.onReconnect())
    room.onLeave((code) => {
      this.stopDots()
      // Our own leave (the scene closing, or taking the farm back) says nothing.
      if (code === CloseCode.CONSENTED) return
      if (code === FARM_CLOSE.replaced) {
        this.current = 'replaced'
        views.toast.hide()
        views.veil.show(VEIL.modalAlpha)
        views.takenOver.show()
        return
      }
      this.current = 'up'
      views.toast.hold(CONNECTION_TEXT.failed)
      onLost()
    })
  }

  get state(): ConnectionState {
    return this.current
  }

  /** The world cannot be played now (taps open nothing). */
  get blocksPlay(): boolean {
    return this.current !== 'up'
  }

  private onDrop(): void {
    this.current = 'reconnecting'
    this.views.veil.show()
    this.dotCount = 0
    const widest = CONNECTION_TEXT.reconnecting + '.'.repeat(CONNECTION_FEEL.maxDots)
    this.views.toast.hold(CONNECTION_TEXT.reconnecting, widest)
    this.stopDots()
    this.dots = this.scene.time.addEvent({
      delay: CONNECTION_FEEL.dotEveryMs,
      loop: true,
      callback: () => {
        this.dotCount = (this.dotCount + 1) % (CONNECTION_FEEL.maxDots + 1)
        this.views.toast.retext(CONNECTION_TEXT.reconnecting + '.'.repeat(this.dotCount))
      },
    })
  }

  private onReconnect(): void {
    this.current = 'up'
    this.stopDots()
    this.views.veil.hide()
    this.views.toast.show(CONNECTION_TEXT.back, undefined, CONNECTION_FEEL.backMs)
  }

  private stopDots(): void {
    this.dots?.remove()
    this.dots = undefined
  }
}
