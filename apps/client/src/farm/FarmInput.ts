import Phaser from 'phaser'
import { ACTION_KEYS } from '../constants/input'
import type { Player } from '../entities/Player'
import { CameraPan } from '../input/CameraPan'
import { KeyboardDirection } from '../input/KeyboardDirection'
import { listenForTaps } from '../input/TapToWalk'
import type { ActionBubbles } from '../interaction/ActionBubbles'
import type { SoilPainter } from '../interaction/SoilPainter'
import type { FishingSpot } from '../fishing/FishingSpot'
import { WorldWalker } from '../world/WorldWalker'
import type { GameMap } from '@ff2/shared'
import type { FarmTouch } from './FarmTouch'

/** What the farm's input needs from the scene; the touch controller and fishing are read when an event comes. */
export interface FarmInputParts {
  scene: Phaser.Scene
  map: GameMap
  player: Player
  bubbles: ActionBubbles
  painter: SoilPainter
  touch: () => FarmTouch
  fishing: () => FishingSpot | undefined
  blocked: () => boolean
  /** A show plays that the player may still drag the view during. */
  viewFree: () => boolean
  canZoom: () => boolean
  /** The farmer set off on their own: drop pending work. */
  onWalkStart: () => void
}

/** The farm's input wiring: keyboard walk, camera pan, taps, fishing taps and the window resize. */
export class FarmInput {
  readonly walker: WorldWalker
  readonly pan: CameraPan

  constructor(parts: FarmInputParts) {
    const { scene, player, bubbles, painter } = parts
    const keyboard = scene.input.keyboard ? new KeyboardDirection(scene.input.keyboard) : undefined
    this.walker = new WorldWalker(scene, player, parts.map.collision, keyboard, parts.onWalkStart)
    // No camera bounds: the player can walk to the map's edge and see the black world beyond it.
    this.walker.snapCamera()
    // A one-finger drag from a bubble, or with a tool in hand, paints tiles instead of panning (way 3).
    this.pan = new CameraPan(
      scene,
      (over) =>
        parts.viewFree() ||
        (!parts.blocked() &&
          !parts.touch().startsOnUi(over) &&
          !painter.paintsOnDrag &&
          !parts.touch().feeding &&
          !parts.touch().laysFence),
      () => {
        this.walker.stopFollowing()
        bubbles.close()
      },
      this.walker,
      (over) => parts.canZoom() && !parts.touch().startsOnUi(over),
      (dy) => parts.touch().onWheel(dy),
    )
    const onResize = (size: Phaser.Structs.Size) => {
      scene.cameras.main.setSize(size.width, size.height)
    }
    scene.scale.on(Phaser.Scale.Events.RESIZE, onResize)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.scale.off(Phaser.Scale.Events.RESIZE, onResize))
    if (scene.input.keyboard) {
      for (const name of ACTION_KEYS) scene.input.keyboard.addKey(name).on('down', () => parts.touch().onActionKey())
    }
    // A fishing tap starts on pointer-down. Its release still belongs to that beat even after a long press.
    const fishingTaps = new WeakSet<Phaser.Input.Pointer>()
    scene.input.on(
      Phaser.Input.Events.POINTER_DOWN,
      (pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
        const fishing = parts.fishing()
        fishingTaps.delete(pointer)
        if (fishing?.ownsTap) {
          fishingTaps.add(pointer)
          if (!parts.blocked()) fishing.pointerDown(pointer, over, parts.touch().startsOnUi(over))
        } else parts.touch().onPointerDown(pointer, over)
      },
    )
    listenForTaps(scene, (worldX, worldY, over, pointer) => {
      if (!fishingTaps.has(pointer)) parts.touch().onTap(worldX, worldY, over)
    })
    scene.input.on(Phaser.Input.Events.POINTER_MOVE, (pointer: Phaser.Input.Pointer) =>
      parts.touch().onPointerMove(pointer),
    )
    scene.input.on(Phaser.Input.Events.POINTER_UP, (pointer: Phaser.Input.Pointer) =>
      parts.touch().onPointerUp(pointer),
    )
  }
}
