import type { WorldWalker } from '../world/WorldWalker'
import { FAR_ZOOM } from '../view/worldZoom'
import Phaser from 'phaser'
import { TAP_MAX_TRAVEL_ART_PX } from '../constants/input'

/** Decides whether a one-finger drag that starts over these objects may pan (false: it belongs to them). */
export type OneFingerPanGate = (over: readonly Phaser.GameObjects.GameObject[]) => boolean

/**
 * Drag to pan the camera (Lucas, 2026-12-05): two fingers over the world; one finger (or the mouse) once it travels past a
 * tap, unless `canOneFingerPan` refuses (a drag from a bubble, later a tool in hand, paints instead). A gesture that
 * panned is not a tap until every finger lifts. `onPanStart` lets the scene stop following the player.
 */
export class CameraPan {
  private lastX = 0
  private lastY = 0
  private oneFingerAllowed = false
  private panning = false
  private gestureIsPan = false
  private span = 0
  private pair?: [Phaser.Input.Pointer, Phaser.Input.Pointer]
  private pinching = false
  private allowPair = false

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly canOneFingerPan: OneFingerPanGate,
    private readonly onPanStart: () => void,
    private readonly walker: WorldWalker,
    private readonly canZoom: OneFingerPanGate = canOneFingerPan,
    private readonly toolWheel?: (dy: number) => boolean,
  ) {
    const input = scene.input
    input.on(Phaser.Input.Events.POINTER_DOWN, this.onDown, this)
    input.on(Phaser.Input.Events.POINTER_MOVE, this.onMove, this)
    input.on(Phaser.Input.Events.POINTER_UP, this.onUp, this)
    input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onUp, this)
    input.on(Phaser.Input.Events.POINTER_WHEEL, this.onWheel, this)
    // Phaser delivers one move per finger. Read the pair together before the light map follows the camera.
    scene.events.on(Phaser.Scenes.Events.PRE_UPDATE, this.trackPair, this)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
      scene.events.off(Phaser.Scenes.Events.PRE_UPDATE, this.trackPair, this),
    )
  }

  /** Whether the current (or just finished) gesture panned, so its pointer-ups are not taps. */
  get consumedGesture(): boolean {
    return this.gestureIsPan
  }

  private onDown(_pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]): void {
    if (this.pointersDown().length <= 1) {
      this.pair = undefined
      this.gestureIsPan = false
      this.panning = false
      this.oneFingerAllowed = this.canOneFingerPan(over)
      this.allowPair = this.canZoom(over)
    } else {
      this.gestureIsPan = true
      if (!this.allowPair || !this.canZoom(over)) {
        this.panning = false
        return
      }
      this.pinching = false
      const [a, b] = this.pointersDown()
      this.pair = [a!, b!]
      this.span = this.distance()
      this.start()
    }
  }

  private onMove(pointer: Phaser.Input.Pointer): void {
    if (!this.panning) {
      const travel = Math.hypot(pointer.x - pointer.downX, pointer.y - pointer.downY)
      if (!this.gestureIsPan && pointer.isDown && this.oneFingerAllowed && travel > TAP_MAX_TRAVEL_ART_PX) this.start()
      return
    }
    if (this.pointersDown().length !== 1) return
    const previousX = this.lastX
    const previousY = this.lastY
    this.readFocus()
    this.walker.frame(previousX, previousY, this.lastX, this.lastY, 1)
  }

  private distance() {
    if (!this.pair) return 0
    const [a, b] = this.pair
    return Math.hypot(a.x - b.x, a.y - b.y)
  }

  private trackPair() {
    if (!this.panning) return
    const span = this.distance()
    if (!span) return
    const x = this.lastX,
      y = this.lastY
    this.readFocus()
    if (!this.span) this.span = span
    if (Math.abs(span - this.span) > 8) this.pinching = true
    this.walker.frame(x, y, this.lastX, this.lastY, this.pinching ? span / this.span : 1)
    if (this.pinching) this.span = span
  }

  private onWheel(pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[], _dx: number, dy: number) {
    if (!dy || this.panning || !this.canZoom(over) || this.toolWheel?.(dy)) return
    const { zoom } = this.scene.cameras.main
    if ((zoom >= 1 && dy < 0) || (zoom <= FAR_ZOOM && dy > 0)) return
    this.onPanStart()
    this.walker.frame(pointer.x, pointer.y, pointer.x, pointer.y, Math.exp(-dy * 0.0015))
  }

  private onUp(): void {
    // The last two-finger move may still be queued when the first release arrives.
    if (this.pair) {
      this.trackPair()
      this.pair = undefined
    }
    if (this.pointersDown().length === 0) this.panning = false
    // From two fingers to one: re-anchor so the remaining finger does not jump the camera.
    else if (this.panning) this.readFocus()
  }

  private start(): void {
    this.gestureIsPan = true
    this.panning = true
    this.readFocus()
    this.onPanStart()
  }

  private pointersDown(): Phaser.Input.Pointer[] {
    const { pointer1, pointer2, mousePointer } = this.scene.input
    return [pointer1, pointer2, mousePointer].filter(
      (pointer): pointer is Phaser.Input.Pointer => pointer?.isDown === true,
    )
  }

  /** The point the camera tracks: the midpoint of the fingers down, or the one finger (or mouse). */
  private readFocus(): void {
    const down = this.pair ?? this.pointersDown()
    if (down.length === 0) return
    this.lastX = down.reduce((sum, pointer) => sum + pointer.x, 0) / down.length
    this.lastY = down.reduce((sum, pointer) => sum + pointer.y, 0) / down.length
  }
}
