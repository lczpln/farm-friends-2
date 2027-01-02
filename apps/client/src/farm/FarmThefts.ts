import { estufaOf } from './plotSpace'
import Phaser from 'phaser'
import {
  FARM_MSG,
  INTERIOR_MAP,
  MAP_ID,
  type StealRequest,
  itemName,
  THEFT,
  THEFT_REFUSAL,
  THEFT_EVENT,
  tileToWorld,
  vec2,
  type Vec2,
  type TheftNotice,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type { GameAudio } from '../audio/GameAudio'
import type { Overhead } from '../chores/pinPose'
import { SOUND } from '../constants/audio'
import { DEPTH } from '../constants/depth'
import { ICONS_KEY } from '../constants/entry'
import { BUBBLE_RADIUS } from '../constants/interaction'
import {
  THEFT_BAR,
  THEFT_CYCLE,
  theftFrame,
  milkTheftFrame,
  type TheftGesture,
  THEFT_FEEL,
  THEFT_ICON,
  LOOT_FLIGHT,
  THEFT_MASK,
  THEFT_REFUSAL_FALLBACK,
  THEFT_REFUSAL_TEXT,
  THEFT_TEXT,
} from '../constants/theft'
import type { Box } from '../names/nameBox'
import { onRoomMessage } from '../net/onRoomMessage'
import { sendIfOpen } from '../net/sendIfOpen'
import type { GameFeedback } from '../state/GameFeedback'
import { waitWords } from '../ui/duration'
import { iconFrame } from '../ui/icons'
import type { ScreenPoint } from '../ui/kit/FlyingIcons'
import type { Toast } from '../ui/kit/Toast'
import type { CropLayer } from './CropLayer'
import { TheftChase } from './TheftChase'
import type { Player } from '../entities/Player'
import type { DogStoryParts } from './DogStory'
import { GuardDog } from './GuardDog'
import { TheftBar } from './TheftBar'
import { sameTheftArea, canTakeFrom, holdsForAll, maskHeight } from './theftRules'

function animalArea(area: string) {
  return area === INTERIOR_MAP.barn || area === INTERIOR_MAP.coop
}

export interface FarmTheftsParts {
  area: () => string | null
  /** Keeps the players' names off a bar; returns the top of this player's own name while it shows (world px). */
  keepNamesOffBar: (bounds: Phaser.Geom.Rectangle, sessionId: string) => number | undefined
  localGesture: (gesture?: TheftGesture) => void
  position: () => Vec2
  walk: (x: number, y: number) => boolean
  walking: () => boolean
  clear: (a: Vec2, b: Vec2) => boolean
  stop: () => void
  blocked: () => boolean
  story: Pick<DogStoryParts, 'home' | 'store' | 'walker' | 'collision'>
  doghouse: Phaser.GameObjects.Image | undefined
  /** The ground under the doghouse while the owner carries it. */
  doghouseGround: () => Vec2 | undefined
  scene: Phaser.Scene
  room: Room
  /** This screen is the owner's: they may catch thieves. */
  owner: boolean
  crops: CropLayer
  /** The fruit tree that stands in a cell of the yard. */
  treeIn: (u: number, v: number) => Phaser.GameObjects.Image | undefined
  /** Draws what grows on the grass as the room has it now. */
  refreshWilds: () => void
  audio: GameAudio
  toast: Toast
  feedback: GameFeedback
  /** This visitor may take nothing more for now: what they were told to take besides is off. */
  dropRest: () => void
  /** A bar came up, and the mask over it (`overhead`). */
  barShown: () => void
  toScreen: (world: { x: number; y: number }) => ScreenPoint
  /** Where another player stands (world px), by seat. */
  footOf: (sessionId: string) => { x: number; y: number } | undefined
}

interface ShownTheft {
  area: string
  gesture: TheftGesture
  bar: TheftBar
  ceiling: number
}

/**
 * Thefts between friends on the farm's screen (#191): every player there sees a friend's bar fill over a plot and hears
 * the tense loop; the thief sees the harvest pop out and fly into their Bolsa with its stars; the owner's tap starts a chase. Catching
 * the thief interrupts the bar or recovers the latest completed harvest. The server decides; this only shows.
 */
/** Refusals that last until midnight: their notice shows the wait. */
const COOLDOWN_TEXT: Readonly<Record<string, string>> = {
  [THEFT_REFUSAL.caught]: THEFT_TEXT.caughtBefore,
  [THEFT_REFUSAL.thiefLimit]: THEFT_TEXT.thiefLimit,
  [THEFT_REFUSAL.farmLimit]: THEFT_TEXT.farmThiefLimit,
  [THEFT_REFUSAL.victimLimit]: THEFT_TEXT.victimLimit,
}

export class FarmThefts {
  private readonly shown = new Map<string, ShownTheft>()
  /** Keep labels above a fading or breaking bar without prolonging the gesture or the sound. */
  private readonly visible = new Map<string, ShownTheft>()
  private stopLoop: (() => void) | undefined
  /** This visitor asked to take something, and the room did not say yet whether they may. */
  private isAsking = false
  readonly chase: TheftChase

  readonly dog?: GuardDog
  constructor(private readonly parts: FarmTheftsParts) {
    this.chase = new TheftChase(parts)
    if (parts.doghouse)
      this.dog = new GuardDog(parts.scene, parts.doghouse, parts.audio, parts.doghouseGround, {
        ...parts.story,
        room: parts.room,
        owner: parts.owner,
      })
    const unsubscribe = onRoomMessage<TheftNotice>(parts.room, FARM_MSG.theft, (notice) => this.heard(notice))
    // During a disconnect this seat can miss the final stopped/done notice.
    const clear = () => {
      this.isAsking = false
      for (const id of this.shown.keys()) this.take(id)?.bar.destroy()
    }
    parts.room.onDrop(clear)
    parts.room.onLeave(clear)
    parts.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      parts.room.onDrop.remove(clear)
      parts.room.onLeave.remove(clear)
      unsubscribe()
      this.destroy()
    })
  }

  /** The visitor's 'Pegar', standing by it: the server starts the bar (or says why not). */
  request(what: StealRequest): void {
    this.isAsking = sendIfOpen(this.parts.room, FARM_MSG.steal, what)
  }

  /** This visitor's own theft: their bar is filling, or about to. */
  get isTaking(): boolean {
    return this.isAsking || this.shown.has(this.parts.room.sessionId)
  }

  /** Whether this visitor may offer 'Pegar' on (u, v) now. */
  canTake(u: number, v: number): boolean {
    const room = estufaOf(this.parts.scene)
    return !this.parts.owner && canTakeFrom(room ? { plots: room.visitor } : this.parts.room.state, u, v)
  }

  /** Whether a bar is filling now (scripted checks). */
  get taking(): number {
    return this.shown.size
  }

  /** What hangs over the ground here while somebody takes something: each bar, and the mask over it. */
  get overhead(): Overhead {
    const { scene, owner, area, footOf } = this.parts
    const { zoom } = scene.cameras.main
    const half = (owner ? BUBBLE_RADIUS : THEFT_MASK.half) / zoom
    const bars: Box[] = []
    const masks: Box[] = []
    for (const [sessionId, theft] of this.shown) {
      const foot = footOf(sessionId)
      if (!foot || !sameTheftArea(area(), theft.area)) continue
      const { bounds } = theft.bar
      const middle = foot.y - maskHeight((foot.y - bounds.top) * zoom) / zoom
      bars.push(bounds)
      masks.push({ left: foot.x - half, right: foot.x + half, top: middle - half, bottom: middle + half })
    }
    return { bars, masks }
  }

  gestureOf(sessionId: string): TheftGesture | undefined {
    const theft = this.shown.get(sessionId)
    return theft && sameTheftArea(this.parts.area(), theft.area) ? theft.gesture : undefined
  }

  petDog(player: Player) {
    if (this.parts.owner) this.dog?.pet(player)
  }

  update(): void {
    const state = this.parts.room.state as { farmers?: Map<string, unknown>; repairs?: string }
    this.dog?.update(state.farmers?.size ?? 0, state.repairs)
    for (const [id, theft] of this.visible) {
      if (!sameTheftArea(this.parts.area(), theft.area)) {
        this.take(id)
        theft.bar.destroy()
        this.visible.delete(id)
        continue
      }
      if (!theft.bar.visible) {
        this.visible.delete(id)
        continue
      }
      theft.bar.update()
      const bounds = theft.bar.bounds
      const nameTop = this.parts.keepNamesOffBar(bounds, id)
      theft.ceiling = Math.min(bounds.top, nameTop ?? bounds.top)
    }
    this.chase.update(this.visible)
  }

  private heard(notice: TheftNotice): void {
    const mine = notice.sessionId === this.parts.room.sessionId
    if (mine && (notice.event === THEFT_EVENT.started || notice.event === THEFT_EVENT.refused)) this.isAsking = false
    const here = sameTheftArea(this.parts.area(), notice.area)
    // A bark reaches the owner inside the house too. Never project a foreign plot into this room.
    if (notice.event === THEFT_EVENT.started && this.dog?.active && (here || this.parts.owner)) {
      this.dog.warn(here ? (this.parts.footOf(notice.sessionId) ?? this.sourcePoint(notice)) : undefined)
      if (this.parts.owner) this.parts.toast.show(THEFT_TEXT.dogAlert, 'cachorro-latido')
    }
    if (!here) return
    switch (notice.event) {
      case THEFT_EVENT.started:
        this.started(notice)
        return
      case THEFT_EVENT.done:
        this.done(notice, mine)
        return
      case THEFT_EVENT.caught:
        this.caught(notice, mine)
        return
      case THEFT_EVENT.stopped:
        this.take(notice.sessionId)?.bar.fade()
        return
      case THEFT_EVENT.refused:
        if (!mine) return
        this.refuse(notice.refusal, notice.waitMs)
        if (holdsForAll(notice.refusal)) this.parts.dropRest()
    }
  }

  private started(notice: TheftNotice): void {
    this.take(notice.sessionId)?.bar.destroy()
    const takeMs = notice.takeMs ?? THEFT.takeMs
    const bar = new TheftBar(this.parts.scene, () => this.barAnchor(notice), takeMs)
    const offset = animalArea(notice.area) ? 0 : 0.5
    const milking = notice.area === INTERIOR_MAP.barn
    const gesture = {
      get frame() {
        return milking ? milkTheftFrame(bar.share, takeMs) : theftFrame(bar.share, takeMs)
      },
      cycle: milking ? THEFT_CYCLE.milk : THEFT_CYCLE.crop,
      x: notice.u + offset,
      y: notice.v + offset,
    }
    const theft = { area: notice.area, bar, gesture, ceiling: bar.bounds.top }
    this.shown.set(notice.sessionId, theft)
    this.visible.set(notice.sessionId, theft)
    this.parts.barShown()
    if (notice.sessionId === this.parts.room.sessionId) this.parts.localGesture(gesture)
    this.stopLoop ??= this.parts.audio.loop(SOUND.theftLoop)
  }

  /** Taken: on the thief's screen it pops and flies into the Bolsa with its stars; elsewhere to the thief's head. */
  private done(notice: TheftNotice, mine: boolean): void {
    const theft = this.take(notice.sessionId)
    theft?.bar.finish()
    const { crops, feedback, audio, toScreen } = this.parts
    const itemId = notice.itemId
    audio.play(SOUND.theftDone)
    const layer = estufaOf(this.parts.scene) ?? crops
    if (!animalArea(notice.area)) layer.popAt(notice.u, notice.v)
    const tree = this.treeOf(notice)
    // The room's next word has the tree without its fruit: shown at once, not at the farm's next look round.
    if (tree) this.parts.room.onStateChange.once(() => tree.active && this.parts.refreshWilds())
    if (!itemId) return
    const plot = tree ? crownOf(tree) : this.sourcePoint(notice)
    if (mine) {
      const from = toScreen(plot)
      feedback.emit('collected', {
        iconId: itemId,
        qty: notice.qty,
        copies: lootFlying(notice),
        screenX: from.x,
        screenY: from.y,
      })
      feedback.emit('harvestJudged', {
        stars: notice.quality ?? 0,
        xp: 0,
        restedXp: 0,
        screenX: from.x,
        screenY: from.y,
      })
      return
    }
    for (let i = 0; i < lootFlying(notice); i++)
      this.parts.scene.time.delayedCall(i * LOOT_FLIGHT.everyMs, () => this.flyToThief(notice.sessionId, itemId, plot))
  }

  /** Caught: snap the bar without showing loot that was never taken. */
  private caught(notice: TheftNotice, mine: boolean): void {
    const theft = this.take(notice.sessionId)
    this.chase.cancel(notice.sessionId)
    const { audio, toast } = this.parts
    audio.play(SOUND.theftCaught)
    theft?.bar.break()
    if (mine) {
      toast.showCooldown(THEFT_TEXT.caughtThief, comeBack(notice.waitMs), THEFT_ICON)
      this.parts.dropRest()
    } else if (this.parts.owner) {
      if (notice.recovered === 'full') {
        this.parts.feedback.emit('bagFull', { toast: true })
        return
      }
      if (notice.recovered === 'bag' && notice.itemId && notice.qty) {
        // Fly once from the visitor's hands, only after the server actually credited our bag.
        const foot = this.parts.footOf(notice.sessionId)
        const hands = foot
          ? this.parts.toScreen({
              x: foot.x,
              y: foot.y - THEFT_FEEL.thiefHeadAbove / 2,
            })
          : this.parts.toScreen(this.sourcePoint(notice))
        this.parts.feedback.emit('collected', {
          iconId: notice.itemId,
          screenX: hands.x,
          screenY: hands.y,
          trail: true,
        })
        toast.show(THEFT_TEXT.recovered(notice.qty, itemName(notice.itemId)), notice.itemId)
        return
      }
      toast.show(THEFT_TEXT.caughtOwner(notice.name), THEFT_ICON)
    }
  }

  /** Tells this visitor why not, and for a limit of the day how long it lasts. */
  refuse(reason: string | undefined, waitMs?: number): void {
    if (reason === THEFT_REFUSAL.bagFull) {
      this.parts.feedback.emit('bagFull', { toast: true })
      return
    }
    this.parts.audio.play(SOUND.denied)
    const cooldownText = reason && COOLDOWN_TEXT[reason]
    if (cooldownText) {
      this.parts.toast.showCooldown(cooldownText, comeBack(waitMs), THEFT_ICON)
      if (reason !== THEFT_REFUSAL.caught) this.parts.feedback.emit('theftRefused', {})
      return
    }
    this.parts.toast.show(THEFT_REFUSAL_TEXT[reason ?? ''] ?? THEFT_REFUSAL_FALLBACK, THEFT_ICON)
  }

  /** The theft leaves the screen's list; the loop stops with the last one. */
  private take(sessionId: string): ShownTheft | undefined {
    const theft = this.shown.get(sessionId)
    this.shown.delete(sessionId)
    if (theft && sessionId === this.parts.room.sessionId) this.parts.localGesture()
    if (this.shown.size === 0) {
      this.stopLoop?.()
      this.stopLoop = undefined
    }
    return theft
  }

  /** Align with the thief and their name. Give taller crops room to clear the frame. */
  private barAnchor(notice: TheftNotice): { x: number; y: number } {
    const plot = this.sourcePoint(notice)
    const room = estufaOf(this.parts.scene)
    const plant = animalArea(notice.area) ? undefined : (room ?? this.parts.crops).imageOn(notice.u, notice.v)
    const plantTop = plant ? plant.y - plant.displayHeight * plant.originY : plot.y
    const foot = this.parts.footOf(notice.sessionId)
    return {
      x: foot?.x ?? plot.x,
      y: foot ? Math.min(plantTop, foot.y - THEFT_BAR.crouchHeight) : plantTop,
    }
  }

  private treeOf({ area, u, v }: TheftNotice): Phaser.GameObjects.Image | undefined {
    return area === MAP_ID.farm ? this.parts.treeIn(u, v) : undefined
  }

  private sourcePoint({ area, u, v }: TheftNotice): { x: number; y: number } {
    const offset = animalArea(area) ? 0 : 0.5
    return tileToWorld(u + offset, v + offset, vec2())
  }

  /** On everyone else's screen the loot hops to the thief's head and shrinks into them. */
  private flyToThief(sessionId: string, itemId: string, from: { x: number; y: number }): void {
    const foot = this.parts.footOf(sessionId)
    if (!foot) return
    const icon = this.worldIcon(itemId, from)
    this.parts.scene.tweens.add({
      targets: icon,
      x: foot.x,
      y: foot.y - THEFT_FEEL.thiefHeadAbove,
      scale: 0.2,
      duration: THEFT_FEEL.toThiefMs,
      ease: 'Quad.easeIn',
      onComplete: () => icon.destroy(),
    })
  }

  private worldIcon(itemId: string, at: { x: number; y: number }): Phaser.GameObjects.Image {
    return this.parts.scene.add
      .image(at.x, at.y, ICONS_KEY, iconFrame(this.parts.scene, itemId))
      .setScale(0.5)
      .setDepth(DEPTH.names + 2)
  }

  private destroy(): void {
    this.chase.destroy()
    for (const theft of this.visible.values()) theft.bar.destroy()
    this.visible.clear()
    this.shown.clear()
    this.stopLoop?.()
    this.stopLoop = undefined
  }
}

/** How many of what was taken are seen flying, one after another. */
const lootFlying = ({ qty = 1 }: TheftNotice) => Math.min(LOOT_FLIGHT.most, qty)

/** Where the fruit hangs on a tree (world px). */
const crownOf = (tree: Phaser.GameObjects.Image): ScreenPoint => ({
  x: tree.x,
  y: tree.y - tree.displayHeight * THEFT_FEEL.fruitHangsAt,
})

const comeBack = (waitMs = 0): string => THEFT_TEXT.comeBack(waitWords(waitMs))
