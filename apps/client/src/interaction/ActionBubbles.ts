import { vec2, type Vec2 } from '@ff2/shared'
import Phaser from 'phaser'
import { BUBBLE_ICON_KEY, BUBBLE_PAPER_KEY } from '../constants/assets'
import { DEPTH } from '../constants/depth'
import { ACTION_ICON_COLOURS, BUBBLE_RADIUS } from '../constants/interaction'
import { layoutBubbles } from './bubbleLayout'
import type { ChosenAction, Interactable } from './Interactable'

const MAX_BUBBLES = 5

interface Bubble {
  paper: Phaser.GameObjects.Image
  icon: Phaser.GameObjects.Image
}

/**
 * Paper action bubbles beside a tapped thing (one, or an arc). Lives in world space so it stays on the thing while
 * the camera moves. A fixed pool of images: opening and closing allocates nothing.
 */
export class ActionBubbles {
  private readonly bubbles: Bubble[] = []
  private readonly centres: Vec2[] = Array.from({ length: MAX_BUBBLES }, () => vec2())
  private open: Interactable | undefined

  /**
   * `onChoose` gets a bubble tapped (finger lifted on it); `onPress` gets a finger put down on one, so a drag from a
   * paint bubble can start painting before it lifts.
   */
  constructor(scene: Phaser.Scene, onChoose: (choice: ChosenAction) => void, onPress: (choice: ChosenAction) => void) {
    for (let i = 0; i < MAX_BUBBLES; i++) {
      const paper = scene.add
        .image(0, 0, BUBBLE_PAPER_KEY)
        .setDepth(DEPTH.bubbles)
        .setInteractive(
          new Phaser.Geom.Circle(BUBBLE_RADIUS, BUBBLE_RADIUS, BUBBLE_RADIUS),
          Phaser.Geom.Circle.Contains,
        )
        .setVisible(false)
      const icon = scene.add.image(0, 0, BUBBLE_ICON_KEY).setDepth(DEPTH.bubbles).setVisible(false)
      paper.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
        const target = this.open
        const action = target?.actions[i]
        if (target && action) onPress({ target: target.target, action, tile: target.tile })
      })
      paper.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
        const target = this.open
        const action = target?.actions[i]
        this.close()
        if (target && action) onChoose({ target: target.target, action, tile: target.tile })
      })
      this.bubbles.push({ paper, icon })
    }
  }

  get isOpen(): boolean {
    return this.open !== undefined
  }

  /** Whether a game object is one of the bubbles (taps on it are not walks). */
  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return this.bubbles.some((bubble) => bubble.paper === gameObject)
  }

  /** The bubble centres currently shown, in world px (for scripted checks). */
  bubbleCentres(): Vec2[] {
    return this.open ? this.centres.slice(0, this.open.actions.length).map((centre) => vec2(centre.x, centre.y)) : []
  }

  show(interactable: Interactable): void {
    const count = Math.min(interactable.actions.length, MAX_BUBBLES)
    this.open = interactable
    layoutBubbles(interactable.anchor, count, this.centres)
    this.bubbles.forEach(({ paper, icon }, i) => {
      const action = i < count ? interactable.actions[i] : undefined
      // Hidden images get no input, so unused bubbles cannot be tapped.
      paper.setVisible(action !== undefined)
      icon.setVisible(action !== undefined)
      if (!action) return
      const centre = this.centres[i]!
      paper.setPosition(centre.x, centre.y)
      icon.setPosition(centre.x, centre.y).setTint(ACTION_ICON_COLOURS[action])
    })
  }

  close(): void {
    this.open = undefined
    for (const { paper, icon } of this.bubbles) {
      paper.setVisible(false)
      icon.setVisible(false)
    }
  }
}
