import { vec2, type Vec2 } from '@ff2/shared'
import Phaser from 'phaser'
import { DEPTH } from '../constants/depth'
import {
  ACTION_BUBBLE_COLOURS,
  BUBBLE_ICON_COLOUR,
  BUBBLE_OUTLINE_COLOUR,
  BUBBLE_RADIUS,
} from '../constants/interaction'
import { layoutBubbles } from './bubbleLayout'
import type { ChosenAction, Interactable } from './Interactable'

const MAX_BUBBLES = 5
const ICON_SIZE = 4

/**
 * Action bubbles beside a tapped thing (one, or an arc). Lives in world space so it stays on the thing while the
 * camera moves. Provisional look, drawn in code, until asset-atelier's UI kit exists.
 */
export class ActionBubbles {
  private readonly graphics: Phaser.GameObjects.Graphics
  private readonly hitAreas: Phaser.GameObjects.Zone[] = []
  private readonly centres: Vec2[] = Array.from({ length: MAX_BUBBLES }, () => vec2())
  private open: Interactable | undefined

  constructor(scene: Phaser.Scene, onChoose: (choice: ChosenAction) => void) {
    this.graphics = scene.add.graphics().setDepth(DEPTH.bubbles)
    for (let i = 0; i < MAX_BUBBLES; i++) {
      const zone = scene.add
        .zone(0, 0, BUBBLE_RADIUS * 2, BUBBLE_RADIUS * 2)
        .setDepth(DEPTH.bubbles)
        .setInteractive(
          new Phaser.Geom.Circle(BUBBLE_RADIUS, BUBBLE_RADIUS, BUBBLE_RADIUS),
          Phaser.Geom.Circle.Contains,
        )
      zone.input!.enabled = false
      zone.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
        const target = this.open
        const action = target?.actions[i]
        this.close()
        if (target && action) onChoose({ target: target.target, action })
      })
      this.hitAreas.push(zone)
    }
  }

  get isOpen(): boolean {
    return this.open !== undefined
  }

  /** Whether a game object is one of the bubbles (taps on it are not walks). */
  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return this.hitAreas.includes(gameObject as Phaser.GameObjects.Zone)
  }

  /** The bubble centres currently shown, in world px (for scripted checks). */
  bubbleCentres(): Vec2[] {
    return this.open ? this.centres.slice(0, this.open.actions.length).map((centre) => vec2(centre.x, centre.y)) : []
  }

  show(interactable: Interactable): void {
    const count = Math.min(interactable.actions.length, MAX_BUBBLES)
    this.open = interactable
    layoutBubbles(interactable.anchor, count, this.centres)
    this.graphics.clear()
    this.hitAreas.forEach((zone, i) => {
      const active = i < count
      zone.input!.enabled = active
      if (!active) return
      const centre = this.centres[i]!
      zone.setPosition(centre.x, centre.y)
      this.graphics
        .fillStyle(BUBBLE_OUTLINE_COLOUR)
        .fillCircle(centre.x, centre.y, BUBBLE_RADIUS)
        .fillStyle(ACTION_BUBBLE_COLOURS[interactable.actions[i]!])
        .fillCircle(centre.x, centre.y, BUBBLE_RADIUS - 1)
        .fillStyle(BUBBLE_ICON_COLOUR)
        .fillRect(centre.x - ICON_SIZE / 2, centre.y - ICON_SIZE / 2, ICON_SIZE, ICON_SIZE)
    })
    this.graphics.setVisible(true)
  }

  close(): void {
    this.open = undefined
    this.graphics.clear().setVisible(false)
    for (const zone of this.hitAreas) zone.input!.enabled = false
  }
}
