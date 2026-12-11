import { vec2, type Vec2 } from '@ff2/shared'
import Phaser from 'phaser'
import { BUBBLE_PAPER_KEY } from '../constants/assets'
import { DEPTH } from '../constants/depth'
import { HUD_FONT_KEY, ICONS_KEY } from '../constants/entry'
import {
  ACTION_ICONS,
  BUBBLE_COUNT_OFFSET_PX,
  BUBBLE_FEEL,
  BUBBLE_RADIUS,
  BUBBLE_SCREEN_MARGIN_PX,
  MAX_SEED_BUBBLES,
} from '../constants/interaction'
import { iconFrame } from '../ui/icons'
import { layoutBubbles } from './bubbleLayout'
import type { BubbleOption, ChosenAction, Interactable } from './Interactable'
import { TapOutline } from './TapOutline'

const MAX_BUBBLES = Math.max(5, MAX_SEED_BUBBLES)

interface Bubble {
  paper: Phaser.GameObjects.Image
  icon: Phaser.GameObjects.Image
  count: Phaser.GameObjects.BitmapText
}

/** The chosen bubble bursts on its own copy, so the pool is free at once for the next arc (Plantar -> seeds). */
interface Burst {
  paper: Phaser.GameObjects.Image
  icon: Phaser.GameObjects.Image
  specks: Phaser.GameObjects.Rectangle[]
}

/**
 * Paper action bubbles beside a tapped thing (one, or an arc), each with its atelier icon; the planting arc shows
 * seeds with their counts. Lives in world space so it stays on the thing while the camera moves. A fixed pool of
 * images: opening and closing allocates nothing. Bubbles spring up one after another, the chosen one bursts into
 * paper specks and the rest shrink away; what was tapped stays outlined while they are open (TapOutline).
 */
export class ActionBubbles {
  private readonly bubbles: Bubble[] = []
  private readonly centres: Vec2[] = Array.from({ length: MAX_BUBBLES }, () => vec2())
  private open: Interactable | undefined
  private options: BubbleOption[] = []
  private readonly outline: TapOutline
  private readonly burst: Burst

  /**
   * `onChoose` gets a bubble tapped (finger lifted on it); `onPress` gets a finger put down on one, so a drag from a
   * paint bubble can start painting before it lifts.
   */
  constructor(
    private readonly scene: Phaser.Scene,
    onChoose: (choice: ChosenAction) => void,
    onPress: (choice: ChosenAction) => void,
    /** Screen px kept free at the top (the HUD's bottom); none by default. */
    private readonly topInset: () => number = () => 0,
  ) {
    this.outline = new TapOutline(scene)
    this.burst = {
      paper: scene.add.image(0, 0, BUBBLE_PAPER_KEY).setDepth(DEPTH.bubbles).setVisible(false),
      icon: scene.add.image(0, 0, ICONS_KEY).setDepth(DEPTH.bubbles).setVisible(false),
      specks: Array.from({ length: BUBBLE_FEEL.specks }, (_, i) =>
        scene.add
          .rectangle(
            0,
            0,
            BUBBLE_FEEL.speckSize,
            BUBBLE_FEEL.speckSize,
            BUBBLE_FEEL.speckColours[i % BUBBLE_FEEL.speckColours.length],
          )
          .setDepth(DEPTH.bubbles)
          .setVisible(false),
      ),
    }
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
        if (choice) this.burstFrom(this.bubbles[i]!)
        this.close(i)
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

  /** Closes the bubbles: they shrink away (one that burst, `burst`, is hidden at once) and the outline goes. */
  close(burst?: number): void {
    this.open = undefined
    this.options = []
    this.outline.hide()
    this.bubbles.forEach((bubble, i) => {
      const { paper, icon, count } = bubble
      this.scene.tweens.killTweensOf([paper, icon, count])
      count.setVisible(false)
      // A shrinking bubble takes no more taps.
      paper.disableInteractive()
      if (!paper.visible || i === burst) {
        paper.setVisible(false)
        icon.setVisible(false)
        return
      }
      this.scene.tweens.add({
        targets: [paper, icon],
        scale: BUBBLE_FEEL.outScale,
        alpha: 0,
        duration: BUBBLE_FEEL.outMs,
        ease: 'Quad.easeIn',
        onComplete: () => {
          paper.setVisible(false)
          icon.setVisible(false)
        },
      })
    })
  }

  private showOptions(interactable: Interactable, options: BubbleOption[]): void {
    this.open = interactable
    this.options = options.slice(0, MAX_BUBBLES)
    layoutBubbles(interactable.anchor, this.options.length, this.centres)
    this.keepOnScreen(this.options.length)
    this.outline.show(interactable.outline)
    this.bubbles.forEach(({ paper, icon, count }, i) => {
      const option = this.options[i]
      this.scene.tweens.killTweensOf([paper, icon, count])
      // Hidden images get no input, so unused bubbles cannot be tapped.
      paper.setVisible(option !== undefined)
      icon.setVisible(option !== undefined)
      count.setVisible(option?.count !== undefined)
      if (!option) return
      const centre = this.centres[i]!
      paper.setPosition(centre.x, centre.y).setInteractive()
      icon.setPosition(centre.x, centre.y).setFrame(iconFrame(this.scene, option.iconId))
      this.springIn([paper, icon], i)
      if (option.count !== undefined) {
        // Whole pixels from the top left: a half-pixel origin drops glyph columns.
        count
          .setText(String(option.count))
          .setOrigin(0, 0)
          .setPosition(
            Math.round(centre.x + BUBBLE_COUNT_OFFSET_PX - count.width / 2),
            Math.round(centre.y + BUBBLE_COUNT_OFFSET_PX - count.height / 2),
          )
          .setAlpha(0)
        this.scene.tweens.add({ targets: count, alpha: 1, delay: this.inDelay(i) + BUBBLE_FEEL.inMs / 2, duration: 1 })
      }
    })
  }

  private inDelay(i: number): number {
    return i * BUBBLE_FEEL.staggerMs
  }

  /**
   * A bubble springs up where it stands: it grows past its size and settles. Only its scale moves, never its
   * centre, so a finger (or a script) on the centre hits it from the first frame.
   */
  private springIn(parts: Phaser.GameObjects.Image[], i: number): void {
    for (const part of parts) part.setScale(BUBBLE_FEEL.fromScale).setAlpha(1)
    this.scene.tweens.add({
      targets: parts,
      scale: 1,
      delay: this.inDelay(i),
      duration: BUBBLE_FEEL.inMs,
      ease: BUBBLE_FEEL.inEase,
    })
  }

  /** The chosen bubble swells and vanishes while paper specks fly out of it. */
  private burstFrom(bubble: Bubble): void {
    const { paper, icon, specks } = this.burst
    this.scene.tweens.killTweensOf([paper, icon, ...specks])
    paper.setPosition(bubble.paper.x, bubble.paper.y).setScale(bubble.paper.scale).setAlpha(1).setVisible(true)
    icon
      .setFrame(bubble.icon.frame.name)
      .setPosition(bubble.icon.x, bubble.icon.y)
      .setScale(bubble.icon.scale)
      .setAlpha(1)
      .setVisible(true)
    this.scene.tweens.add({
      targets: [paper, icon],
      scale: BUBBLE_FEEL.popScale,
      alpha: 0,
      duration: BUBBLE_FEEL.popMs,
      ease: 'Quad.easeOut',
      onComplete: () => {
        paper.setVisible(false)
        icon.setVisible(false)
      },
    })
    specks.forEach((speck, i) => {
      const angle = (i / specks.length) * Math.PI * 2
      speck.setPosition(paper.x, paper.y).setAlpha(1).setVisible(true)
      this.scene.tweens.add({
        targets: speck,
        x: Math.round(paper.x + Math.cos(angle) * (BUBBLE_RADIUS + BUBBLE_FEEL.speckReach)),
        y: Math.round(paper.y + Math.sin(angle) * (BUBBLE_RADIUS + BUBBLE_FEEL.speckReach)),
        alpha: 0,
        duration: BUBBLE_FEEL.speckMs,
        ease: 'Quad.easeOut',
        onComplete: () => speck.setVisible(false),
      })
    })
  }

  /** Slides the whole arc so every bubble stays inside the camera's view (a tap near the screen's edge), below the top inset. */
  private keepOnScreen(count: number): void {
    const view = this.scene.cameras.main.worldView
    const margin = BUBBLE_RADIUS + BUBBLE_SCREEN_MARGIN_PX
    let dx = 0
    let dy = 0
    for (let i = 0; i < count; i++) {
      const { x, y } = this.centres[i]!
      dx = Math.max(dx, view.left + margin - x)
      dx = Math.min(dx, view.right - margin - x)
      dy = Math.max(dy, view.top + this.topInset() + margin - y)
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
    return {
      target: target.target,
      pieceId: target.pieceId,
      action: option.action,
      tile: target.tile,
      seedId: option.seedId,
    }
  }
}
