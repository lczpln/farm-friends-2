import Phaser from 'phaser'
import { TAP_MAX_TRAVEL_ART_PX } from '../constants/input'

export type TapHandler = (
  worldX: number,
  worldY: number,
  over: readonly Phaser.GameObjects.GameObject[],
  pointer: Phaser.Input.Pointer,
) => void

/** Calls `onTap` with the world point of a tap or click, and the interactive objects under it. Drags are ignored. */
export function listenForTaps(scene: Phaser.Scene, onTap: TapHandler): void {
  scene.input.on(
    Phaser.Input.Events.POINTER_UP,
    (pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      const travel = Math.hypot(pointer.upX - pointer.downX, pointer.upY - pointer.downY)
      if (travel > TAP_MAX_TRAVEL_ART_PX) return
      const world = pointer.positionToCamera(scene.cameras.main) as Phaser.Math.Vector2
      onTap(world.x, world.y, over, pointer)
    },
  )
}
