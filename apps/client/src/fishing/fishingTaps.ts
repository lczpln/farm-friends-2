import type { Vec2 } from '@ff2/shared'
import Phaser from 'phaser'
import { listenForTaps } from '../input/TapToWalk'
import type { FishingSpot } from './FishingSpot'

type Over = readonly Phaser.GameObjects.GameObject[]

export interface FishingTapsParts {
  scene: Phaser.Scene
  fishing: () => FishingSpot | undefined
  /** Nothing may be played now (a show, a trip, a lost connection). */
  blocked: () => boolean
  startsOnUi: (over: Over) => boolean
  /** A finger went down while no line is out. */
  onPointerDown?: (pointer: Phaser.Input.Pointer, over: Over) => void
  /** The ground point (tiles) a tap is for, or undefined when the interface or something else took it. */
  groundOf: (worldX: number, worldY: number, over: Over) => Vec2 | undefined
  /** Whether something to walk on lies over the water there (stones, planks). */
  isFooting?: (tile: Vec2, worldX: number, worldY: number) => boolean
  /** A tap on the ground without the rod in hand. */
  onGroundTap: (tile: Vec2, worldX: number, worldY: number, over: Over) => void
}

/**
 * The taps of a map where one fishes, the only way in for `FishingSpot.pointerDown`: the beats of a cast and its fight,
 * then the rod in hand (`RodInHand.tap`), then the map's own.
 */
export function listenForFishingTaps(parts: FishingTapsParts): void {
  const { scene } = parts
  // A fishing tap starts on pointer-down. Its release still belongs to that beat even after a long press.
  const beats = new WeakSet<Phaser.Input.Pointer>()
  scene.input.on(
    Phaser.Input.Events.POINTER_DOWN,
    (pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      const fishing = parts.fishing()
      beats.delete(pointer)
      if (!fishing?.ownsTap) {
        parts.onPointerDown?.(pointer, over)
        return
      }
      beats.add(pointer)
      if (!parts.blocked()) fishing.pointerDown(pointer, over, parts.startsOnUi(over))
    },
  )
  listenForTaps(scene, (worldX, worldY, over, pointer) => {
    const fishing = parts.fishing()
    if (beats.has(pointer) || fishing?.ownsTap) return
    const tile = parts.groundOf(worldX, worldY, over)
    if (!tile) return
    if (fishing?.rod.isHeld) fishing.rod.tap(tile, parts.isFooting?.(tile, worldX, worldY))
    else parts.onGroundTap(tile, worldX, worldY, over)
  })
}
