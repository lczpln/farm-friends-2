import { vec2, type Vec2 } from '@ff2/shared'
import Phaser from 'phaser'
import { BUBBLE_PAPER_KEY } from '../constants/assets'
import { DEPTH } from '../constants/depth'
import { HUD_FONT_KEY, ICONS_KEY } from '../constants/entry'
import {
  ACTION_ICONS,
  BUBBLE_COUNT_OFFSET_PX,
  BUBBLE_RADIUS,
  BUBBLE_SCREEN_MARGIN_PX,
  MAX_SEED_BUBBLES,
} from '../constants/interaction'
import { iconFrame } from '../ui/icons'
import { layoutBubbles } from './bubbleLayout'
import type { BubbleOption, ChosenAction, Interactable } from './Interactable'

const MAX_BUBBLES = Math.max(5, MAX_SEED_BUBBLES)

interface Bubble {
  paper: Phaser.GameObjects.Image
  icon: Phaser.GameObjects.Image
  count: Phaser.GameObjects.BitmapText
}

/**
 * Paper action bubbles beside a tapped thing (one, or an arc), each with its atelier icon; the planting arc shows
 * seeds with their counts. Lives in world space so it stays on the thing while the camera moves. A fixed pool of
 * images: opening and closing allocates nothing.
 */
export class ActionBubbles {
  private readonly bubbles: Bubble[] = []
  private readonly centres: Vec2[] = Array.from({ length: MAX_BUBBLES }, () => vec2())
  private open: Interactable | undefined
  private options: BubbleOption[] = []

  /**
   * `onChoose` gets a bubble tapped (finger lifted on it); `onPress` gets a finger put down on one, so a drag from a
   * paint bubble can start painting before it lifts.
   */
  constructor(
    private readonly scene: Phaser.Scene,
    onChoose: (choice: ChosenAction) => void,
    onPress: (choice: ChosenAction) => void,
  ) {
    for (let i = 0; i < MAX_BUBBLES; i++) {
      const paper = scene.add
        .image(0, 0, BUBBLE_PAPER_KEY)
        .setDepth(DEPTH.bubbles)
        .setInteractive(
          new Phaser.Geom.Circle(BUBBLE_RADIUS, BUBBLE_RADIUS, BUBBLE_RADIUS),
          Phaser.Geom.Circle.Contains,
        )
        .setVisible(false)
      const icon = scene.add.image(0, 0, ICONS_KEY).setDepth(DEPTH.bubbles).setVisible(false)
      const count = scene.add.bitmapText(0, 0, HUD_FONT_KEY, '').setDepth(DEPTH.bubbles).setVisible(false)
      paper.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
        const choice = this.choiceAt(i)
        if (choice) onPress(choice)
      })
      paper.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
        const choice = this.choiceAt(i)
        this.close()
        if (choice) onChoose(choice)
      })
      this.bubbles.push({ paper, icon, count })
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
    return this.centres.slice(0, this.options.length).map((centre) => vec2(centre.x, centre.y))
  }

  /** The options shown, in bubble order (for scripted checks). */
  shownOptions(): readonly BubbleOption[] {
    return this.options
  }

  /** The actions of a tapped thing. */
  show(interactable: Interactable): void {
    this.showOptions(
      interactable,
      interactable.actions.map((action) => ({ action, iconId: ACTION_ICONS[action] })),
    )
  }

  /** The planting arc over a plot: one bubble per seed. */
  showSeeds(interactable: Interactable, seeds: readonly BubbleOption[]): void {
    this.showOptions(interactable, seeds.slice(0, MAX_SEED_BUBBLES))
  }

  close(): void {
    this.open = undefined
    this.options = []
    for (const { paper, icon, count } of this.bubbles) {
      paper.setVisible(false)
      icon.setVisible(false)
      count.setVisible(false)
    }
  }

  private showOptions(interactable: Interactable, options: BubbleOption[]): void {
    this.open = interactable
    this.options = options.slice(0, MAX_BUBBLES)
    layoutBubbles(interactable.anchor, this.options.length, this.centres)
    this.keepOnScreen(this.options.length)
    this.bubbles.forEach(({ paper, icon, count }, i) => {
      const option = this.options[i]
      // Hidden images get no input, so unused bubbles cannot be tapped.
      paper.setVisible(option !== undefined)
      icon.setVisible(option !== undefined)
      count.setVisible(option?.count !== undefined)
      if (!option) return
      const centre = this.centres[i]!
      paper.setPosition(centre.x, centre.y)
      icon.setPosition(centre.x, centre.y).setFrame(iconFrame(this.scene, option.iconId))
      if (option.count !== undefined) {
        // Whole pixels from the top left: a half-pixel origin drops glyph columns.
        count
          .setText(String(option.count))
          .setOrigin(0, 0)
          .setPosition(
            Math.round(centre.x + BUBBLE_COUNT_OFFSET_PX - count.width / 2),
            Math.round(centre.y + BUBBLE_COUNT_OFFSET_PX - count.height / 2),
          )
      }
    })
  }

  /** Slides the whole arc so every bubble stays inside the camera's view (a tap near the screen's edge). */
  private keepOnScreen(count: number): void {
    const view = this.scene.cameras.main.worldView
    const margin = BUBBLE_RADIUS + BUBBLE_SCREEN_MARGIN_PX
    let dx = 0
    let dy = 0
    for (let i = 0; i < count; i++) {
      const { x, y } = this.centres[i]!
      dx = Math.max(dx, view.left + margin - x)
      dx = Math.min(dx, view.right - margin - x)
      dy = Math.max(dy, view.top + margin - y)
    }
    if (dx === 0 && dy === 0) return
    for (let i = 0; i < count; i++) {
      this.centres[i]!.x = Math.round(this.centres[i]!.x + dx)
      this.centres[i]!.y = Math.round(this.centres[i]!.y + dy)
    }
  }

  private choiceAt(i: number): ChosenAction | undefined {
    const target = this.open
    const option = this.options[i]
    if (!target || !option) return undefined
    return { target: target.target, action: option.action, tile: target.tile, seedId: option.seedId }
  }
}
