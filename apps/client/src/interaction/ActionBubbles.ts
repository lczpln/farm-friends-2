import { vec2, type Vec2 } from '@ff2/shared'
import Phaser from 'phaser'
import { BUBBLE_PAPER_KEY } from '../constants/assets'
import { DEPTH } from '../constants/depth'
import { COUNT_FONT_KEY, ICONS_KEY } from '../constants/entry'
import { BEFRIEND_MARK, FRIEND_WAITING_MARK } from '../constants/friends'
import {
  ACTION,
  ACTION_ICONS,
  countAtOf,
  FARMER_TARGET,
  BUBBLE_EMPTY,
  BUBBLE_FEEL,
  BUBBLE_ICON_TINTS,
  BUBBLE_LIST,
  BUBBLE_LOCKED,
  BUBBLE_MORPH,
  BUBBLE_RADIUS,
  BUBBLE_SCREEN_MARGIN_PX,
  BUBBLE_WHEEL,
  SEED_ARC_PLACES,
  BUBBLE_ARC_EDGE_LIFT,
  BUBBLE_RISKY,
  RISKY_ACTIONS,
  LOCK_BADGE,
} from '../constants/interaction'
import type { Box } from '../names/nameBox'
import { isTooSoon } from './secondTap'
import { prefersReducedMotion, shakeFeel } from '../ui/kit/feel'
import { iconFrame } from '../ui/icons'
import { ensurePipTexture } from '../ui/kit/Pip'
import { bubbleAnchors } from '../view/keepScreensFixed'
import { BubbleRowText } from './BubbleRowText'
import { arcAnchor, lastPlaceOn, layoutBubbles, layoutList, wheelSeat } from './bubbleLayout'
import { paperPillTexture } from './paperBubbleTexture'
import type { ActionId } from '../constants/interaction'
import { BubbleCaptionTag } from './BubbleCaptionTag'
import type {
  BubbleArrangement,
  BubbleCaption,
  BubbleOption,
  ChosenAction,
  Interactable,
  OwnFarmer,
} from './Interactable'
import { TapOutline } from './TapOutline'

// The clock plus “3h 59” needs its own space under both Move and Store.
const EDIT_TIMER_STEP = 100
// Clear the top of the running press and its progress bar outdoors and indoors.
const TIMER_LIFT = 140
const MAX_BUBBLES = 8
const ROW_ICON_SCALE = 0.5
/** What a bubble's icon wears at its lower right. */
const MARKS: Partial<Record<ActionId, typeof BEFRIEND_MARK | typeof FRIEND_WAITING_MARK>> = {
  [ACTION.befriend]: BEFRIEND_MARK,
  [ACTION.friendWaiting]: FRIEND_WAITING_MARK,
}
const ARRANGEMENTS = { arc: layoutBubbles, list: layoutList } as const

interface Bubble {
  paper: Phaser.GameObjects.Image
  icon: Phaser.GameObjects.Image
  /** The small disc on a friendship icon: a plus to add, a letter while waiting. */
  mark: Phaser.GameObjects.Image
  count: Phaser.GameObjects.BitmapText
  /** The line under it (a price, the Nível it waits for, #139). */
  caption: BubbleCaptionTag
  /** A list row's text (#649). */
  rowText: BubbleRowText
  /** Drawn as a row of a list. */
  row: boolean
  /** Shown greyed out (BubbleOption.empty). */
  empty: boolean
  /** The padlock of a bubble a visitor may not use (#405). */
  lock: Phaser.GameObjects.Image
  /** The running refusal (squash, then shake), stopped when a new tap restarts it. */
  refusal: Phaser.Tweens.Tween[]
  shakeStart: Phaser.Time.TimerEvent | undefined
  /** Where the paper and icon stand at rest, and the count beside them (x, world px). */
  homeX: number
  iconX: number
  countX: number
  lockX: number
}

/** What the bubbles call back. */
export interface BubbleHandlers {
  /** A bubble tapped (finger lifted on it). */
  onChoose: (choice: ChosenAction) => void
  /** A finger put down on a bubble, so a drag from a paint bubble can start painting before it lifts. */
  onPress?: (choice: ChosenAction) => void
  /** A greyed-out bubble tapped: it shakes and stays open (#312). */
  onRefuse?: (choice: ChosenAction) => void
  /** Screen px kept free at the top (the HUD's bottom); none by default. */
  topInset?: () => number
}

/** Counts shown on an arc's action bubbles; a count of 0 greys its bubble out (Plantar with no seeds, #312). */
export type ActionCounts = Partial<Record<ActionId, number>>

/**
 * What else an arc's action bubble may carry: a line under it, and greyed out (the garden sign, #139).
 * `iconId` swaps the action's usual icon: a bare coin greyed out says nothing, the box it opens does (#439).
 * `seedId` makes Plantar the bubble of that seed, with nothing left to pick.
 */
export interface ActionExtra {
  caption?: BubbleCaption
  empty?: boolean
  locked?: boolean
  iconId?: string
  seedId?: string
  /** A tap leaves the bubbles open, to turn into others (`morph`). */
  opensList?: boolean
}
export type ActionExtras = Partial<Record<ActionId, ActionExtra>>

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
  /** Where the open bubbles flew out of (`morph`), to fold back into. */
  private foldPoint: Vec2 | undefined
  private folding = false
  private foldTimer: Phaser.Time.TimerEvent | undefined
  /** The arc turning to other seeds (`turn`). */
  private wheel: Phaser.Tweens.Tween | undefined
  private options: BubbleOption[] = []
  /** When the bubbles on show opened (scene ms). */
  private openedAt = 0
  private readonly outline: TapOutline
  private readonly burst: Burst

  private readonly topInset: () => number

  constructor(
    private readonly scene: Phaser.Scene,
    handlers: BubbleHandlers,
  ) {
    const { onChoose, onPress, onRefuse } = handlers
    this.topInset = handlers.topInset ?? (() => 0)
    this.outline = new TapOutline(scene)
    this.burst = {
      paper: scene.add.image(0, 0, BUBBLE_PAPER_KEY).setDepth(DEPTH.actionArc).setVisible(false),
      icon: scene.add.image(0, 0, ICONS_KEY).setDepth(DEPTH.actionArc).setVisible(false),
      specks: Array.from({ length: BUBBLE_FEEL.specks }, (_, i) =>
        scene.add
          .rectangle(
            0,
            0,
            BUBBLE_FEEL.speckSize,
            BUBBLE_FEEL.speckSize,
            BUBBLE_FEEL.speckColours[i % BUBBLE_FEEL.speckColours.length],
          )
          .setDepth(DEPTH.actionArc)
          .setVisible(false),
      ),
    }
    for (const mark of Object.values(MARKS)) ensurePipTexture(scene, mark)
    for (let i = 0; i < MAX_BUBBLES; i++) {
      const paper = scene.add
        .image(0, 0, BUBBLE_PAPER_KEY)
        .setDepth(DEPTH.actionArc)
        .setInteractive(
          new Phaser.Geom.Circle(BUBBLE_RADIUS, BUBBLE_RADIUS, BUBBLE_RADIUS),
          (circle: Phaser.Geom.Circle, x: number, y: number) => this.hits(i, circle, x, y),
        )
        .setVisible(false)
      const icon = scene.add.image(0, 0, ICONS_KEY).setDepth(DEPTH.actionArc).setVisible(false)
      const mark = scene.add.image(0, 0, BEFRIEND_MARK.key).setDepth(DEPTH.actionArc).setVisible(false)
      const count = scene.add.bitmapText(0, 0, COUNT_FONT_KEY, '').setDepth(DEPTH.actionArc).setVisible(false)
      const lock = scene.add.image(0, 0, LOCK_BADGE.key).setDepth(DEPTH.actionArc).setVisible(false)
      paper.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
        if (this.ridesBy(i)) return
        const choice = this.choiceAt(i)
        if (choice && !this.bubbles[i]!.empty) onPress?.(choice)
      })
      paper.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
        if (this.ridesBy(i) || this.isAsking) return
        const choice = this.choiceAt(i)
        const bubble = this.bubbles[i]!
        if (choice && bubble.empty) {
          this.refuse(i)
          onRefuse?.(choice)
          return
        }
        // The bubble that turns into a list stays where it is for `morph`.
        if (choice && this.options[i]!.opensList) {
          onChoose(choice)
          return
        }
        if (choice) this.burstFrom(bubble)
        this.close(i)
        if (choice) onChoose(choice)
      })
      const caption = new BubbleCaptionTag(scene)
      const rowText = new BubbleRowText(scene)
      this.bubbles.push({
        rowText,
        row: false,
        paper,
        icon,
        mark,
        count,
        caption,
        empty: false,
        lock,
        refusal: [],
        shakeStart: undefined,
        homeX: 0,
        iconX: 0,
        countX: 0,
        lockX: 0,
      })
    }
  }

  /** A tap in bubble `i`'s own pixels: its disc, or its whole row. */
  private hits(i: number, circle: Phaser.Geom.Circle, x: number, y: number): boolean {
    if (!this.bubbles[i]!.row) return Phaser.Geom.Circle.Contains(circle, x, y)
    return x >= 0 && y >= 0 && x <= BUBBLE_LIST.width && y <= BUBBLE_LIST.height
  }

  get selectedPiece() {
    return this.open?.pieceId
  }
  /** The chore the open bubbles are about, if any. */
  get selectedChore(): number | undefined {
    return this.open?.choreId
  }
  get isOpen(): boolean {
    return this.open !== undefined
  }

  /** Whether a game object is one of the bubbles (taps on it are not walks). */
  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return this.bubbles.some((bubble) => bubble.paper === gameObject)
  }

  /** The box round each open bubble (world px). */
  get covers(): Box[] {
    const reach = BUBBLE_RADIUS / this.scene.cameras.main.zoom
    return this.bubbleCentres().map(({ x, y }) => ({
      left: x - reach,
      right: x + reach,
      top: y - reach,
      bottom: y + reach,
    }))
  }

  /** The bubble centres currently shown, in world px (for scripted checks). */
  bubbleCentres(): Vec2[] {
    const anchor = this.open?.anchor
    const zoom = this.scene.cameras.main.zoom
    return this.centres
      .slice(0, this.options.length)
      .map(({ x, y }) =>
        anchor ? vec2(anchor.x + (x - anchor.x) / zoom, anchor.y + (y - anchor.y) / zoom) : vec2(x, y),
      )
  }

  /** The options shown, in bubble order (for scripted checks). */
  shownOptions(): readonly BubbleOption[] {
    return this.options
  }

  /**
   * The actions of a tapped thing, some with a count (`counts`; 0 shows the bubble greyed out) or a line under them
   * (`extras`, which may grey them out too).
   */
  show(interactable: Interactable, counts: ActionCounts = {}, extras: ActionExtras = {}): void {
    const { farmer, actions } = interactable
    if (farmer && actions.every((action) => action === ACTION.walk)) {
      this.showFarmer(farmer, interactable.tile)
      return
    }
    this.showOptions(
      interactable,
      (farmer ? [...actions, ACTION.react] : actions).map((action) => {
        const count = counts[action]
        const extra = extras[action]
        const locked = extra?.locked === true
        const empty = count === 0 || extra?.empty === true || locked
        const risky = RISKY_ACTIONS.has(action)
        return {
          action,
          iconId: extra?.iconId ?? ACTION_ICONS[action],
          seedId: extra?.seedId,
          count,
          empty,
          locked,
          caption: extra?.caption,
          opensList: extra?.opensList,
          risky,
        }
      }),
    )
  }

  /** The stickers over the player's own farmer, in the same arc as the seeds. */
  private showFarmer({ anchor, outline, options }: OwnFarmer, tile: Vec2): void {
    this.showOptions({ target: FARMER_TARGET, anchor, outline, tile, actions: [] }, [...options])
  }

  /** The stickers' arc keeps over the farmer as they walk (`anchor`: over them now, world px). */
  followFarmer(anchor: Vec2): void {
    const { open } = this
    if (open?.target !== FARMER_TARGET) return
    const dx = Math.round(anchor.x - open.anchor.x)
    const dy = Math.round(anchor.y - open.anchor.y)
    if (dx === 0 && dy === 0) return
    for (const point of [open.anchor, ...this.centres]) {
      point.x += dx
      point.y += dy
    }
    for (const bubble of this.bubbles) {
      bubble.homeX += dx
      bubble.iconX += dx
      for (const part of [bubble.paper, bubble.icon]) part.setPosition(part.x + dx, part.y + dy)
    }
  }

  /** The planting arc over a plot: one bubble per seed, the last one turning it when there are more (`turn`). */
  showSeeds(interactable: Interactable, seeds: readonly BubbleOption[]): void {
    this.showOptions(interactable, [...seeds])
  }

  /**
   * The open arc turns like a wheel to `options`: its bubbles ride out past the left end and the new ones ride in from
   * under the last bubble, which turned it. That one stays under the finger, but for a page with fewer seeds, laid out as
   * any arc of so many (Lucas 2026-12-27): there it slides to its new place. A tap on it while it turns goes straight on.
   */
  turn(options: readonly BubbleOption[]): void {
    const target = this.open
    if (!target) return
    const turning = this.wheel !== undefined
    const arrive = () => {
      const before = this.options.length
      const stood = arcAnchor(this.centres, before)
      this.showOptions(target, [...options], 'arc', 'wheel')
      if (prefersReducedMotion()) return
      const places = this.options.length
      const stands = arcAnchor(this.centres, places)
      const moved = vec2(stood.x - stands.x, stood.y - stands.y)
      this.ride(lastPlaceOn(places, before), 0, BUBBLE_WHEEL.inMs, BUBBLE_WHEEL.inEase, moved)
    }
    if (turning || prefersReducedMotion()) {
      arrive()
      return
    }
    for (const bubble of this.bubbles.slice(0, this.options.length - 1)) {
      const { paper, icon, count, lock } = bubble
      this.stopRefusal(bubble)
      this.scene.tweens.killTweensOf([paper, icon, count, lock])
    }
    this.ride(0, -(this.options.length - 1), BUBBLE_WHEEL.outMs, BUBBLE_WHEEL.outEase, vec2(), arrive)
  }

  /**
   * The seeds of the open arc ride it from `from` to `to` places beside their own. As they come in, the last bubble goes
   * from where it stood, at place `from`, to its own, and the whole arc settles from `moved` beside where it belongs.
   */
  private ride(from: number, to: number, duration: number, ease: string, moved: Vec2, onDone?: () => void): void {
    const places = this.options.length
    const last = places - 1
    const wheel = { turned: from }
    const seat = () => {
      // The share of the way in still to go; riding out, only the seeds move.
      const left = from > 0 ? wheel.turned / from : 0
      const button = last + (from - last) * left
      for (let i = 0; i < places; i++) {
        const { paper, icon, count, lock, homeX, iconX, countX, lockX } = this.bubbles[i]!
        const at = wheelSeat(places, i, i === last ? button : i + wheel.turned, button)
        const dx = Math.round(at.dx + moved.x * left)
        const dy = Math.round(at.dy + moved.y * left)
        // Everything on the bubble goes along with its paper.
        const down = this.centres[i]!.y + dy - paper.y
        for (const part of [paper, icon, count, lock]) part.y += down
        paper.setX(homeX + dx)
        icon.setX(iconX + dx)
        // The last one keeps its size: it is only pressed in (`pressIn`).
        if (i === last) continue
        paper.setScale(at.scale)
        icon.setScale(at.scale)
        count.setX(countX + dx).setAlpha(at.scale < 1 ? 0 : this.countAlpha(i))
        lock.setX(lockX + dx).setAlpha(at.scale < 1 ? 0 : 1)
      }
    }
    // The counts and padlocks land with the wheel, not when a bubble that springs up would show them.
    this.scene.tweens.killTweensOf(this.bubbles.flatMap(({ count, lock }) => [count, lock]))
    seat()
    this.wheel = this.scene.tweens.add({
      targets: wheel,
      turned: to,
      duration,
      ease,
      onUpdate: seat,
      onComplete: () => {
        seat()
        this.wheel = undefined
        onDone?.()
      },
    })
  }

  /** The arc is turning to other seeds: a tap beside it was meant for the bubble that turns it, so it closes nothing. */
  get isTurning(): boolean {
    return this.wheel !== undefined
  }

  /** Just asked for a second tap: the rest of a double tap counts for nothing, on a bubble or beside them. */
  get isAsking(): boolean {
    return this.isOpen && this.options.some((option) => isTooSoon(option, this.scene.time.now - this.openedAt))
  }

  /** A seed passing under the finger as the arc turns: a tap in a hurry must not plant it, nor close the arc. */
  private ridesBy(i: number): boolean {
    return this.wheel !== undefined && i < this.options.length - 1
  }

  private countAlpha(i: number): number {
    return this.options[i]?.empty ? BUBBLE_EMPTY.countAlpha : 1
  }

  /** The bubble that turned the wheel is pressed in and springs back. */
  private pressIn({ paper, icon }: Bubble): void {
    const { scale, ms } = BUBBLE_WHEEL.press
    if (!prefersReducedMotion()) this.scene.tweens.add({ targets: [paper, icon], scale, duration: ms, yoyo: true })
  }

  /** An arc of ready-made bubbles (the cart's stops, #184). */
  showArc(interactable: Interactable, options: BubbleOption[], arrangement?: BubbleArrangement): void {
    this.showOptions(interactable, options, arrangement)
  }

  /** Whether the open bubbles came out of one of them (`morph`) and can fold back into it. */
  get isMorphed(): boolean {
    return this.foldPoint !== undefined
  }

  /**
   * The open bubble `index` turns into new bubbles (#649): they fly out of it into place, while the first bubble
   * (walk) slides over to its own.
   */
  morph(index: number, options: BubbleOption[], arrangement: BubbleArrangement): void {
    const target = this.open
    const source = this.bubbles[index]
    if (!target || !source) return
    const from = vec2(source.paper.x, source.paper.y)
    const walk = vec2(this.bubbles[0]!.paper.x, this.bubbles[0]!.paper.y)
    this.showOptions(target, options, arrangement, (i) => (i === 0 ? walk : from))
    this.foldPoint = from
    this.puff(from)
  }

  /** The reverse of `morph`: the bubbles are sucked back to where they came from, and `options` pop up again. */
  fold(options: BubbleOption[], arrangement: BubbleArrangement = 'arc'): void {
    const target = this.open
    const into = this.foldPoint
    if (!target || !into || this.folding) return
    this.folding = true
    const unfold = () => {
      const walk = vec2(this.bubbles[0]!.paper.x, this.bubbles[0]!.paper.y)
      this.showOptions(target, options, arrangement, (i) => (i === 0 ? walk : into))
      this.puff(into)
    }
    if (prefersReducedMotion()) {
      unfold()
      return
    }
    const rows = this.bubbles.slice(1, this.options.length)
    rows.forEach((bubble, i) => {
      const { paper, icon, rowText } = bubble
      this.stopRefusal(bubble)
      paper.disableInteractive()
      this.scene.tweens.killTweensOf([paper, icon, rowText.container])
      for (const part of [paper, icon, rowText.container]) {
        this.scene.tweens.add({
          targets: part,
          x: into.x,
          y: into.y,
          scale: part.scale * BUBBLE_MORPH.fromScale,
          alpha: 0,
          delay: i * (BUBBLE_MORPH.staggerMs / 2),
          duration: BUBBLE_MORPH.foldMs,
          ease: 'Quad.easeIn',
        })
      }
    })
    const last = (rows.length - 1) * (BUBBLE_MORPH.staggerMs / 2)
    this.foldTimer = this.scene.time.delayedCall(last + BUBBLE_MORPH.foldMs, unfold)
  }

  /** A part travels from `from` to where it was just laid out, growing from `grow` of its size as it goes. */
  private travel(
    part: Phaser.GameObjects.Image | Phaser.GameObjects.Container,
    from: Vec2,
    delay: number,
    grow: number,
  ): void {
    const { x, y, scale } = part
    part
      .setPosition(from.x, from.y)
      .setScale(scale * grow)
      .setAlpha(1)
    this.scene.tweens.add({ targets: part, x, y, scale, delay, duration: BUBBLE_MORPH.openMs, ease: BUBBLE_MORPH.ease })
  }

  /** Paper specks fly out of a point. */
  private puff(at: Vec2): void {
    this.burst.specks.forEach((speck, i) => {
      this.scene.tweens.killTweensOf(speck)
      const angle = (i / this.burst.specks.length) * Math.PI * 2
      speck.setPosition(at.x, at.y).setAlpha(1).setVisible(true)
      this.scene.tweens.add({
        targets: speck,
        x: Math.round(at.x + Math.cos(angle) * (BUBBLE_RADIUS + BUBBLE_FEEL.speckReach)),
        y: Math.round(at.y + Math.sin(angle) * (BUBBLE_RADIUS + BUBBLE_FEEL.speckReach)),
        alpha: 0,
        duration: BUBBLE_FEEL.speckMs,
        ease: 'Quad.easeOut',
        onComplete: () => speck.setVisible(false),
      })
    })
  }

  private forgetMorph(): void {
    this.wheel?.stop()
    this.wheel = undefined
    this.foldTimer?.remove()
    this.foldTimer = undefined
    this.foldPoint = undefined
    this.folding = false
  }

  /** Closes the bubbles: they shrink away (one that burst, `burst`, is hidden at once) and the outline goes. */
  close(burst?: number): void {
    this.forgetMorph()
    this.open?.onSelection?.(false)
    this.open = undefined
    this.options = []
    this.outline.hide()
    this.bubbles.forEach((bubble, i) => {
      const { paper, icon, mark, count, caption, lock, rowText } = bubble
      this.stopRefusal(bubble)
      this.scene.tweens.killTweensOf([paper, icon, mark, count, lock, caption.container, rowText.container])
      count.setVisible(false)
      lock.setVisible(false)
      // A shrinking bubble takes no more taps.
      paper.disableInteractive()
      if (!paper.visible || i === burst) {
        paper.setVisible(false)
        icon.setVisible(false)
        mark.setVisible(false)
        caption.hide()
        rowText.hide()
        return
      }
      this.scene.tweens.add({
        targets: [paper, icon, mark, caption.container, rowText.container],
        scale: BUBBLE_FEEL.outScale,
        alpha: 0,
        duration: BUBBLE_FEEL.outMs,
        ease: 'Quad.easeIn',
        onComplete: () => {
          paper.setVisible(false)
          icon.setVisible(false)
          mark.setVisible(false)
          caption.hide()
          rowText.hide()
        },
      })
    })
  }

  private showOptions(
    interactable: Interactable,
    options: BubbleOption[],
    arrangement: BubbleArrangement = 'arc',
    /** Where bubble `i` flies in from, or 'wheel' (`turn` moves them), instead of springing up where it stands. */
    from?: ((i: number) => Vec2) | 'wheel',
  ): void {
    this.forgetMorph()
    this.open?.onSelection?.(false)
    this.open = interactable
    interactable.onSelection?.(true)
    this.options = options.slice(0, MAX_BUBBLES)
    this.openedAt = this.scene.time.now
    bubbleAnchors.set(this.scene, interactable.anchor)
    ARRANGEMENTS[arrangement](interactable.anchor, this.options.length, this.centres)
    // Leave room for the workbench's two recipe names or the two edit countdowns above a machine.
    const countdown = this.options.some((o) => o.action === ACTION.move && o.caption)
    const grain = this.options[0]?.action === ACTION.grind
    const feed = this.options[0]?.action === ACTION.feed
    const processor = this.options.some((o) => o.action === ACTION.fillMachine) && !this.options[0]?.input
    if (this.options[0]?.machine || countdown || grain || feed || processor) {
      const step = processor ? 60 : grain ? 66 : feed ? 135 : countdown ? EDIT_TIMER_STEP : 104
      for (let i = 0; i < this.options.length; i++) {
        this.centres[i]!.x = Math.round(interactable.anchor.x + (i - (this.options.length - 1) / 2) * step)
        if (countdown || (processor && this.options.length === 1))
          this.centres[i]!.y = Math.round(interactable.anchor.y - TIMER_LIFT)
        else if (grain || processor) this.centres[i]!.y = Math.round(interactable.anchor.y - 90)
        else if (feed) this.centres[i]!.y = Math.round(interactable.anchor.y - 78)
      }
    }
    // Two rows keep both kinds and all four qualities reachable on phones.
    if (this.options[0]?.input && this.options.length > 4) {
      for (let index = 0; index < this.options.length; index++) {
        const columns = index < 4 ? 4 : this.options.length - 4
        const centre = this.centres[index]!
        centre.x = Math.round(interactable.anchor.x + ((index % 4) - (columns - 1) / 2) * 58)
        centre.y = Math.round(interactable.anchor.y - (index < 4 ? 160 : 84))
      }
    }
    this.keepOnScreen(this.options.length, countdown)
    this.outline.show(interactable.outline)
    this.bubbles.forEach((bubble, i) => {
      const { paper, icon, mark, count, caption, lock, rowText } = bubble
      const option = this.options[i]
      this.stopRefusal(bubble)
      this.scene.tweens.killTweensOf([paper, icon, mark, count, lock, caption.container, rowText.container])
      // Hidden images get no input, so unused bubbles cannot be tapped.
      paper.setVisible(option !== undefined)
      icon.setVisible(option !== undefined)
      const look = option && MARKS[option.action]
      mark.setVisible(look !== undefined)
      count.setVisible(option?.count !== undefined)
      lock.setVisible(option?.locked === true)
      caption.hide()
      rowText.hide()
      if (!option) return
      const centre = this.centres[i]!
      bubble.row = option.rowText !== undefined
      paper.setTexture(
        bubble.row ? paperPillTexture(this.scene, BUBBLE_LIST.width, BUBBLE_LIST.height) : BUBBLE_PAPER_KEY,
      )
      bubble.homeX = centre.x
      bubble.iconX = bubble.row ? centre.x - BUBBLE_LIST.width / 2 + BUBBLE_LIST.iconX : centre.x
      paper.setPosition(centre.x, centre.y).setInteractive()
      icon
        .setPosition(bubble.iconX, centre.y)
        .setFrame(iconFrame(this.scene, option.iconId))
        .setTint(BUBBLE_ICON_TINTS[option.action])
      this.setEmpty(bubble, option.empty === true)
      if (option.risky && !option.empty) paper.setTint(BUBBLE_RISKY.paperTint)

      if (option.rowText !== undefined) rowText.show(option.rowText, centre.x, centre.y)
      // A row is low: its icon stands at half size inside it.
      const iconScale = bubble.row ? ROW_ICON_SCALE : 1
      if (from === 'wheel') {
        paper.setScale(1).setAlpha(1)
        icon.setScale(1).setAlpha(1)
        if (i === this.options.length - 1) this.pressIn(bubble)
      } else if (from && !prefersReducedMotion()) {
        paper.setScale(1)
        icon.setScale(iconScale)
        // Walk (the first) only slides over; the rest grow out, the one nearest to where they come from first.
        const grow = i === 0 ? 1 : BUBBLE_MORPH.fromScale
        const delay = i === 0 ? 0 : (this.options.length - 1 - i) * BUBBLE_MORPH.staggerMs
        this.travel(paper, from(i), delay, grow)
        this.travel(icon, from(i), delay, grow)
        if (bubble.row) this.travel(rowText.container, from(i), delay, grow)
      } else {
        this.springIn([paper], i)
        this.springIn([icon], i, iconScale)
        if (bubble.row) this.springIn([rowText.container], i)
      }
      if (look) {
        mark.setTexture(look.key).setPosition(centre.x + look.offsetX, centre.y + look.offsetY)
        this.springIn([mark], i)
      }
      if (bubble.empty && !option.locked) icon.setAlpha(BUBBLE_EMPTY.iconAlpha)
      if (option.locked) {
        this.applyLock(bubble, 0, option.count !== undefined)
        lock.setAlpha(0)
        // The padlock lands once its bubble has sprung up, like a count.
        this.scene.tweens.add({ targets: lock, alpha: 1, delay: this.inDelay(i) + BUBBLE_FEEL.inMs / 2, duration: 1 })
      }
      if (option.caption) {
        // The line springs up with its bubble, always in full ink: it says why a greyed bubble cannot be chosen (critic).
        caption.show(option.caption, centre.x, centre.y)
        this.springIn([caption.container], i)
      }
      if (option.count !== undefined) {
        // Whole pixels from the top left: a half-pixel origin drops glyph columns.
        const at = countAtOf(option.action)
        count
          .setText(String(option.count))
          .setOrigin(0, 0)
          .setPosition(Math.round(centre.x + at.x - count.width / 2), Math.round(centre.y + at.y - count.height / 2))
          .setAlpha(0)
        bubble.countX = count.x
        const alpha = option.empty ? BUBBLE_EMPTY.countAlpha : 1
        this.scene.tweens.add({ targets: count, alpha, delay: this.inDelay(i) + BUBBLE_FEEL.inMs / 2, duration: 1 })
      }
    })
  }

  /** A visitor may arrive or leave with the arc already open. */
  setActionLocked(action: ActionId, locked: boolean, countdown?: string) {
    const i = this.options.findIndex((choice) => choice.action === action)
    this.setBubbleLocked(i, locked, countdown, 2)
  }

  /** A player may level up while the plot's seed picker is open (#636). */
  setSeedLocked(seedId: string, locked: boolean, caption?: string) {
    const i = this.options.findIndex((choice) => choice.action === ACTION.plant && choice.seedId === seedId)
    this.setBubbleLocked(i, locked, caption, 0)
  }

  private setBubbleLocked(i: number, locked: boolean, text: string | undefined, inset: number) {
    const option = this.options[i]
    const bubble = this.bubbles[i]
    if (!option || !bubble) return
    if (option.caption?.text !== text) {
      option.caption = text ? { text } : undefined
      if (option.caption) bubble.caption.show(option.caption, bubble.homeX, bubble.paper.y)
      else bubble.caption.hide()
    }
    if (!!option.locked === locked) return
    this.stopRefusal(bubble)
    option.locked = locked
    option.empty = locked
    this.setEmpty(bubble, locked)
    bubble.lock.setVisible(locked)
    if (locked) {
      this.applyLock(bubble, inset, option.count !== undefined)
      if (option.count !== undefined) bubble.count.setAlpha(BUBBLE_EMPTY.countAlpha)
    } else {
      bubble.iconX = bubble.homeX
      bubble.icon.setPosition(bubble.homeX, bubble.paper.y).setAlpha(1)
      if (option.count !== undefined) bubble.count.setAlpha(1)
    }
  }

  private applyLock(bubble: Bubble, inset = 0, hasCount = false) {
    const { paper, icon, lock } = bubble
    const offset = BUBBLE_LOCKED.badgeOffsetPx
    paper.setTint(BUBBLE_LOCKED.paperTint)
    // The four-way arrow fills its frame. Make room for the badge inside the rim.
    icon.setPosition(paper.x - inset, paper.y - inset).setAlpha(BUBBLE_LOCKED.iconAlpha)
    // When a count sits at the lower right (seed bubbles), place the padlock at the upper left so neither overlaps.
    const lockX = hasCount ? paper.x - offset : paper.x + offset - inset / 2
    const lockY = hasCount ? paper.y - offset : paper.y + offset - inset
    lock.setPosition(Math.round(lockX), Math.round(lockY)).setAlpha(1)
    bubble.iconX = icon.x
    bubble.lockX = lock.x
  }

  /** Greys a bubble out or gives it back its colour (a pooled bubble serves both). */
  private setEmpty(bubble: Bubble, empty: boolean): void {
    const { paper, icon } = bubble
    bubble.empty = empty
    if (empty) {
      paper.setTint(BUBBLE_EMPTY.paperTint)
      if (!icon.filters) icon.enableFilters()
      icon.filters!.internal.clear()
      icon.filters!.internal.addColorMatrix().colorMatrix.saturate(BUBBLE_EMPTY.iconSaturate)
    } else {
      paper.clearTint()
      icon.filters?.internal.clear()
    }
  }

  /**
   * A greyed-out bubble was tapped: it squashes, springs back past its size and shakes sideways, then stands where
   * it was. A new tap restarts it from rest, so offsets never stack.
   */
  private refuse(i: number): void {
    const bubble = this.bubbles[i]!
    const { paper, icon, count, caption, rowText } = bubble
    this.stopRefusal(bubble)
    if (prefersReducedMotion()) return
    // A row does not squash: its icon keeps its own size.
    const parts = bubble.row ? [paper] : [paper, icon, rowText.container]
    // A tap during the spring-in: the bubble stands at its size before it squashes.
    this.scene.tweens.killTweensOf(parts)
    for (const part of parts) part.setScale(1)
    const { squash } = BUBBLE_EMPTY
    const squashIn = this.scene.tweens.add({
      targets: parts,
      scaleX: squash.scaleX,
      scaleY: squash.scaleY,
      duration: squash.ms,
      ease: 'Quad.easeOut',
      onComplete: () => {
        const settle = this.scene.tweens.add({
          targets: parts,
          scaleX: 1,
          scaleY: 1,
          duration: BUBBLE_EMPTY.settleMs,
          ease: BUBBLE_EMPTY.settleEase,
        })
        bubble.refusal.push(settle)
      },
    })
    if (bubble.lock.visible) {
      // The padlock swings once on its own: the refusal is seen, not only heard.
      const { degrees, ms } = BUBBLE_LOCKED.swing
      bubble.lock.setAngle(0)
      bubble.refusal.push(
        this.scene.tweens.add({
          targets: bubble.lock,
          angle: { from: -degrees, to: degrees },
          duration: ms,
          yoyo: true,
          ease: 'Sine.easeInOut',
          onComplete: () => bubble.lock.setAngle(0),
        }),
      )
    }
    const shakeStart = this.scene.time.delayedCall(BUBBLE_EMPTY.shakeDelayMs, () => {
      const parts = [paper, icon, count, bubble.lock, caption.container, rowText.container]
      bubble.refusal.push(shakeFeel(this.scene, parts, BUBBLE_EMPTY.shake))
    })
    bubble.refusal.push(squashIn)
    bubble.shakeStart = shakeStart
  }

  /** Stops a running refusal and puts the bubble back at rest: its size, its centre, its count beside it. */
  private stopRefusal(bubble: Bubble): void {
    bubble.shakeStart?.remove()
    bubble.shakeStart = undefined
    if (bubble.refusal.length === 0) return
    for (const tween of bubble.refusal) tween.stop()
    bubble.refusal.length = 0
    const { paper, icon, count, caption, rowText } = bubble
    paper.setScale(1).setX(bubble.homeX)
    icon.setScale(bubble.row ? ROW_ICON_SCALE : 1).setX(bubble.iconX)
    rowText.container.setScale(1).setX(bubble.homeX)
    count.setX(bubble.countX)
    bubble.lock.setX(bubble.lockX).setAngle(0)
    caption.container.setX(bubble.homeX)
  }

  private inDelay(i: number): number {
    return i * BUBBLE_FEEL.staggerMs
  }

  /**
   * A bubble springs up where it stands: it grows past its size and settles. Only its scale moves, never its
   * centre, so a finger (or a script) on the centre hits it from the first frame.
   */
  private springIn(parts: (Phaser.GameObjects.Image | Phaser.GameObjects.Container)[], i: number, scale = 1): void {
    for (const part of parts) part.setScale(BUBBLE_FEEL.fromScale * scale).setAlpha(1)
    this.scene.tweens.add({
      targets: parts,
      scale,
      delay: this.inDelay(i),
      duration: BUBBLE_FEEL.inMs,
      ease: BUBBLE_FEEL.inEase,
    })
  }

  /** The chosen bubble swells and vanishes while paper specks fly out of it. */
  private burstFrom(bubble: Bubble): void {
    const { paper, icon } = this.burst
    this.scene.tweens.killTweensOf([paper, icon])
    paper
      .setTexture(bubble.paper.texture.key)
      .setPosition(bubble.paper.x, bubble.paper.y)
      .setScale(bubble.paper.scale)
      .setAlpha(1)
      .setVisible(true)
    icon
      .setFrame(bubble.icon.frame.name)
      .setTint(bubble.icon.tintTopLeft)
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
    this.puff(vec2(paper.x, paper.y))
  }

  /**
   * Slides the whole arc so every bubble and the line under it stay inside the camera's view (a tap near the screen's
   * edge), below the top inset.
   */
  private keepOnScreen(count: number, countdown: boolean): void {
    const { worldView: view, zoom } = this.scene.cameras.main
    const origin = this.open!.anchor
    const left = origin.x + (view.left - origin.x) * zoom
    const right = origin.x + (view.right - origin.x) * zoom
    const top = origin.y + (view.top - origin.y) * zoom
    const rowMargin = BUBBLE_LIST.width / 2 + BUBBLE_SCREEN_MARGIN_PX
    const margin =
      (this.options[0]?.action === ACTION.fillMachine && count === 1
        ? 110
        : countdown
          ? EDIT_TIMER_STEP / 2
          : this.options[0]?.machine
            ? 48
            : BUBBLE_RADIUS) + BUBBLE_SCREEN_MARGIN_PX
    let dx = 0
    let drop = -Infinity
    for (let i = 0; i < count; i++) {
      const { x, y } = this.centres[i]!
      const { rowText, caption } = this.options[i]!
      const tag = caption && this.bubbles[i]!.caption.layOut(caption)
      const line = tag ? tag.width / 2 + BUBBLE_SCREEN_MARGIN_PX : 0
      const rise = tag ? tag.rise + BUBBLE_SCREEN_MARGIN_PX : 0
      const side = Math.max(rowText === undefined ? margin : rowMargin, line)
      dx = Math.max(dx, left + side - x)
      dx = Math.min(dx, right - side - x)
      drop = Math.max(drop, top + this.topInset() + Math.max(margin, rise) - y)
    }
    // The ends of a full seed arc hang low: pushed off its plot, one would cover the farmer's face (critic).
    const isPushed = dx !== 0 && count >= SEED_ARC_PLACES && this.options[0]!.action === ACTION.plant
    const dy = Math.max(drop, isPushed ? -BUBBLE_ARC_EDGE_LIFT : 0)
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
      choreId: target.choreId,
      action: option.action,
      tile: target.tile,
      seedId: option.seedId,
      cornQuality: option.cornQuality,
      input: option.input,
      machine: option.machine,
      reaction: option.reaction,
      stop: option.stop,
      confirmed: option.confirmed,
    }
  }
}
