import { CloseCode, type Room } from '@colyseus/sdk'
import { FARM_CLOSE } from '@ff2/shared'
import type Phaser from 'phaser'
import { CONNECTION_TEXT, RESUME_PING_TIMEOUT_MS } from '../constants/net'
import { CONNECTION_FEEL, VEIL } from '../constants/ui'
import type { Toast } from '../ui/kit/Toast'
import type { Veil } from '../ui/kit/Veil'
import type { TakenOverPanel } from '../ui/TakenOverPanel'
import type { OnFirstOpen } from '../ui/window/OnFirstOpen'

export type ConnectionState = 'up' | 'checking' | 'reconnecting' | 'recovering' | 'replaced'

export interface ConnectionViews {
  toast: Toast
  veil: Veil
  takenOver: OnFirstOpen<TakenOverPanel>
}

/** Keep the same map while the transport recovers. A lost seat is terminal for this
 * watch: only the next scene's own room can unlock its input. */
export class ConnectionWatch {
  private current: ConnectionState = 'up'
  private dots: Phaser.Time.TimerEvent | undefined
  private probe: number | undefined
  private noticeTimer: number | undefined
  private disposed = false
  private keyboardWasEnabled = false
  private covered = false

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly room: Room,
    private readonly views: ConnectionViews,
    onLost: () => void,
    private readonly leaving: () => boolean = () => false,
    /** The map comes in again after a drop instead of going on where it was. */
    comesInAgain = false,
  ) {
    room.onDrop(() => {
      if (this.ended) return
      this.block()
      window.clearTimeout(this.probe)
      this.probe = undefined
      // On wake the close can follow the visibility event or precede it. Do not flash
      // a toast if the first reconnect attempt already tells us the seat has expired.
      if (document.visibilityState !== 'visible' || this.current === 'checking') {
        this.waitForSeat()
      } else this.showReconnecting()
    })
    room.onReconnect(() => {
      if (this.ended) return
      if (comesInAgain) {
        this.lost(onLost)
        return
      }
      // The SDK invokes this before sending its handshake acknowledgement.
      queueMicrotask(() => this.checkSeat())
    })
    room.onLeave((code) => {
      if (this.ended || code === CloseCode.CONSENTED) return
      if (code === FARM_CLOSE.replaced) {
        this.stopDots()
        this.cancelProbe()
        this.block()
        this.current = 'replaced'
        scene.input.enabled = true
        views.toast.hide()
        views.veil.show(VEIL.modalAlpha)
        views.takenOver.get().show()
        return
      }
      this.lost(onLost)
    })
    document.addEventListener('visibilitychange', this.visibility)
    scene.events.once('shutdown', () => {
      this.disposed = true
      if (this.blocksPlay) this.unblock()
      document.removeEventListener('visibilitychange', this.visibility)
      this.cancelProbe()
      this.stopDots()
    })
  }

  get state(): ConnectionState {
    return this.covered && this.current === 'up' ? 'recovering' : this.current
  }
  /** The panel that says the map was opened somewhere else. */
  get takenOver(): TakenOverPanel | undefined {
    return this.views.takenOver.made
  }
  get blocksPlay(): boolean {
    return this.covered || this.current !== 'up'
  }

  /** The new world exists under the recovery splash before it can be played. */
  setCovered(covered: boolean): void {
    if (covered) this.block()
    this.covered = covered
    if (!this.blocksPlay) this.unblock()
    if (this.current === 'replaced') this.scene.input.enabled = true
  }

  /** This room is over for the scene: the map comes in again on a new seat. */
  private lost(onLost: () => void): void {
    this.stopDots()
    this.cancelProbe()
    this.block()
    this.current = 'recovering'
    onLost()
  }

  private unblock(): void {
    this.scene.input.enabled = true
    if (this.scene.input.keyboard) this.scene.input.keyboard.enabled = this.keyboardWasEnabled
  }
  private get ended(): boolean {
    return this.disposed || this.leaving() || this.current === 'replaced' || this.current === 'recovering'
  }

  private block(): void {
    if (!this.blocksPlay) this.keyboardWasEnabled = this.scene.input.keyboard?.enabled ?? false
    this.scene.input.enabled = false
    if (this.scene.input.keyboard) this.scene.input.keyboard.enabled = false
  }

  private readonly visibility = () => {
    if (document.visibilityState !== 'visible') this.cancelProbe()
    else this.checkSeat()
  }

  private waitForSeat(): void {
    if (this.current === 'reconnecting') return
    this.current = 'checking'
    if (document.visibilityState === 'visible' && this.noticeTimer === undefined) {
      this.noticeTimer = window.setTimeout(() => this.showReconnecting(), CONNECTION_FEEL.dotEveryMs)
    }
  }

  /** A mobile socket can look open until the first round trip after waking.
   * A healthy answer resumes immediately regardless of time spent in the background. */
  private checkSeat(): void {
    if (this.ended || document.visibilityState !== 'visible') return
    this.block()
    this.waitForSeat()
    if (this.room.reconnection.isReconnecting || this.probe !== undefined) return
    const probe = window.setTimeout(() => {
      this.cancelProbe()
      // Let the SDK try the same seat before attempting a fresh join.
      this.room.connection.close(CloseCode.MAY_TRY_RECONNECT)
    }, RESUME_PING_TIMEOUT_MS)
    this.probe = probe
    this.room.ping(() => {
      if (this.probe !== probe || this.ended) return
      this.cancelProbe()
      if (this.current === 'reconnecting') {
        this.stopDots()
        this.views.veil.hide()
        this.views.toast.hide()
      }
      this.current = 'up'
      if (!this.covered) this.unblock()
    })
  }

  private cancelProbe(): void {
    window.clearTimeout(this.probe)
    window.clearTimeout(this.noticeTimer)
    this.probe = undefined
    this.noticeTimer = undefined
  }

  private showReconnecting(): void {
    if (this.current === 'reconnecting' || this.ended) return
    this.current = 'reconnecting'
    this.views.veil.show()
    let count = 0
    const widest = CONNECTION_TEXT.reconnecting + '.'.repeat(CONNECTION_FEEL.maxDots)
    this.views.toast.hold(CONNECTION_TEXT.reconnecting, widest)
    this.dots = this.scene.time.addEvent({
      delay: CONNECTION_FEEL.dotEveryMs,
      loop: true,
      callback: () => {
        count = (count + 1) % (CONNECTION_FEEL.maxDots + 1)
        this.views.toast.retext(CONNECTION_TEXT.reconnecting + '.'.repeat(count))
      },
    })
  }

  private stopDots(): void {
    this.dots?.remove()
    this.dots = undefined
  }
}
