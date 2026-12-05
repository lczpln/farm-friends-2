import Phaser from 'phaser'
import { TAP_MAX_TRAVEL_ART_PX } from '../constants/input'

/** Decides whether a one-finger drag that starts over these objects may pan (false: it belongs to them). */
export type OneFingerPanGate = (over: readonly Phaser.GameObjects.GameObject[]) => boolean

/**
 * Drag to pan the camera (Lucas, 2026-12-05): two fingers always; one finger (or the mouse) once it travels past a
 * tap, unless `canOneFingerPan` refuses (a drag from a bubble, later a tool in hand, paints instead). A gesture that
 * panned is not a tap until every finger lifts. `onPanStart` lets the scene stop following the player.
 */
export class CameraPan {
  private lastX = 0
  private lastY = 0
  private oneFingerAllowed = false
  private panning = false
  private gestureIsPan = false

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly canOneFingerPan: OneFingerPanGate,
    private readonly onPanStart: () => void,
  ) {
    const input = scene.input
    input.on(Phaser.Input.Events.POINTER_DOWN, this.onDown, this)
    input.on(Phaser.Input.Events.POINTER_MOVE, this.onMove, this)
    input.on(Phaser.Input.Events.POINTER_UP, this.onUp, this)
  }

  /** Whether the current (or just finished) gesture panned, so its pointer-ups are not taps. */
  get consumedGesture(): boolean {
    return this.gestureIsPan
  }

  private onDown(_pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]): void {
    if (this.pointersDown().length <= 1) {
      this.gestureIsPan = false
      this.panning = false
      this.oneFingerAllowed = this.canOneFingerPan(over)
    } else {
      this.start()
    }
  }

  private onMove(pointer: Phaser.Input.Pointer): void {
    if (!this.panning) {
      const travel = Math.hypot(pointer.x - pointer.downX, pointer.y - pointer.downY)
      if (pointer.isDown && this.oneFingerAllowed && travel > TAP_MAX_TRAVEL_ART_PX) this.start()
      return
    }
    const previousX = this.lastX
    const previousY = this.lastY
    this.readFocus()
    const camera = this.scene.cameras.main
    // Pointer coordinates are game (art) pixels and the camera zoom is 1, so the scroll moves by the same amount.
    camera.scrollX -= this.lastX - previousX
    camera.scrollY -= this.lastY - previousY
  }

  private onUp(): void {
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
    const down = this.pointersDown()
    if (down.length === 0) return
    this.lastX = down.reduce((sum, pointer) => sum + pointer.x, 0) / down.length
    this.lastY = down.reduce((sum, pointer) => sum + pointer.y, 0) / down.length
  }
}
