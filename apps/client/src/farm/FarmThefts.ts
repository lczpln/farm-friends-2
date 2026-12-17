import Phaser from 'phaser'
import {
  FARM_MSG,
  THEFT_REFUSAL,
  THEFT_EVENT,
  tileToWorld,
  vec2,
  worldToTile,
  type FarmRoomView,
  type PlayerDoc,
  type PlotView,
  type TheftNotice,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { DEPTH } from '../constants/depth'
import { ICONS_KEY } from '../constants/entry'
import {
  CATCH_REACH_TILES,
  THEFT_BAR,
  THEFT_FEEL,
  THEFT_ICON,
  THEFT_REFUSAL_FALLBACK,
  THEFT_REFUSAL_TEXT,
  THEFT_TEXT,
} from '../constants/theft'
import { onRoomMessage } from '../net/onRoomMessage'
import type { GameFeedback } from '../state/GameFeedback'
import { iconFrame } from '../ui/icons'
import type { ScreenPoint } from '../ui/kit/FlyingIcons'
import type { Toast } from '../ui/kit/Toast'
import type { CropLayer } from './CropLayer'
import { TheftBar } from './TheftBar'
import { canTakeFrom } from './theftRules'

type PlotMap = { get(key: string): PlotView | undefined }

export interface FarmTheftsParts {
  scene: Phaser.Scene
  room: Room
  /** This screen is the owner's: they may catch thieves. */
  owner: boolean
  crops: CropLayer
  audio: GameAudio
  toast: Toast
  feedback: GameFeedback
  toScreen: (world: { x: number; y: number }) => ScreenPoint
  /** Where another player stands (world px), by seat. */
  footOf: (sessionId: string) => { x: number; y: number } | undefined
  /** A puff of dust on the ground at a world point. */
  dust: (world: { x: number; y: number }) => void
}

interface ShownTheft {
  bar: TheftBar
  u: number
  v: number
  itemId: string
}

/**
 * Thefts between friends on the farm's screen (#191): every player there sees a friend's bar fill over a plot and hears
 * the tense loop; the thief sees the unit pop out and fly into their Bolsa with its stars; the owner taps the thief (or
 * the plot) to catch them, and the bar snaps while the crop drops back. The server decides; this only shows.
 */
export class FarmThefts {
  private readonly shown = new Map<string, ShownTheft>()
  private stopLoop: (() => void) | undefined
  private readonly scratch = vec2()

  constructor(private readonly parts: FarmTheftsParts) {
    onRoomMessage<TheftNotice>(parts.room, FARM_MSG.theft, (notice) => this.heard(notice))
    parts.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy())
  }

  /** The visitor's 'Pegar', standing by the plot: the server starts the bar (or says why not). */
  request(u: number, v: number): void {
    this.parts.room.send(FARM_MSG.steal, { u, v })
  }

  /** Whether this visitor may offer 'Pegar' on (u, v) now. */
  canTake(u: number, v: number, own: PlayerDoc, now: number): boolean {
    return !this.parts.owner && canTakeFrom(this.parts.room.state as Partial<FarmRoomView>, u, v, own, now)
  }

  /** Whether a bar is filling now (scripted checks). */
  get taking(): number {
    return this.shown.size
  }

  /**
   * The owner's tap (tiles): on a thief in the act, or on the plot they take from, it catches them. True when it did,
   * so the tap opens nothing else.
   */
  catchAt(tile: { x: number; y: number }): boolean {
    if (!this.parts.owner) return false
    for (const [sessionId, theft] of this.shown) {
      const foot = this.parts.footOf(sessionId)
      const thief = foot ? worldToTile(foot.x, foot.y, this.scratch) : undefined
      const nearThief = thief && Math.hypot(thief.x - tile.x, thief.y - tile.y) <= CATCH_REACH_TILES
      const onPlot = Math.floor(tile.x) === theft.u && Math.floor(tile.y) === theft.v
      if (!nearThief && !onPlot) continue
      this.parts.room.send(FARM_MSG.catchThief, { sessionId })
      return true
    }
    return false
  }

  update(): void {
    for (const theft of this.shown.values()) theft.bar.update()
  }

  private heard(notice: TheftNotice): void {
    const mine = notice.sessionId === this.parts.room.sessionId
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
        if (mine) this.refused(notice)
    }
  }

  private started(notice: TheftNotice): void {
    this.take(notice.sessionId)?.bar.destroy()
    const itemId = this.cropOn(notice.u, notice.v)
    const bar = new TheftBar(this.parts.scene, this.barAt(notice), itemId || THEFT_ICON)
    this.shown.set(notice.sessionId, { bar, u: notice.u, v: notice.v, itemId })
    this.stopLoop ??= this.parts.audio.loop(SOUND.theftLoop)
  }

  /** Taken: on the thief's screen it pops and flies into the Bolsa with its stars; elsewhere to the thief's head. */
  private done(notice: TheftNotice, mine: boolean): void {
    const theft = this.take(notice.sessionId)
    theft?.bar.finish()
    const { crops, feedback, audio, toScreen } = this.parts
    const itemId = notice.itemId ?? theft?.itemId ?? ''
    audio.play(SOUND.theftDone)
    crops.popAt(notice.u, notice.v)
    if (!itemId) return
    const from = toScreen(theft?.bar.iconPoint ?? this.plotCentre(notice.u, notice.v))
    if (mine) {
      feedback.emit('collected', { iconId: itemId, screenX: from.x, screenY: from.y })
      feedback.emit('harvestJudged', {
        stars: notice.quality ?? 0,
        xp: 0,
        restedXp: 0,
        screenX: from.x,
        screenY: from.y,
      })
      return
    }
    this.flyToThief(notice.sessionId, itemId, theft?.bar.iconPoint ?? this.plotCentre(notice.u, notice.v))
  }

  /** Caught: the bar snaps, the crop that was coming out drops back onto the plant, and both sides are told. */
  private caught(notice: TheftNotice, mine: boolean): void {
    const theft = this.take(notice.sessionId)
    const { audio, toast } = this.parts
    audio.play(SOUND.theftCaught)
    if (theft) {
      theft.bar.break()
      if (theft.itemId) this.dropBack(theft.itemId, theft.bar.iconPoint, notice.u, notice.v)
    }
    if (mine) toast.show(THEFT_TEXT.caughtThief, THEFT_ICON)
    else if (this.parts.owner) toast.show(THEFT_TEXT.caughtOwner(notice.name), THEFT_ICON)
  }

  private refused(notice: TheftNotice): void {
    if (notice.refusal === THEFT_REFUSAL.bagFull) {
      const at = this.parts.toScreen(this.plotCentre(notice.u, notice.v))
      this.parts.feedback.emit('bagFull', { screenX: at.x, screenY: at.y })
      return
    }
    this.parts.audio.play(SOUND.denied)
    this.parts.toast.show(THEFT_REFUSAL_TEXT[notice.refusal ?? ''] ?? THEFT_REFUSAL_FALLBACK, THEFT_ICON)
  }

  /** The theft leaves the screen's list; the loop stops with the last one. */
  private take(sessionId: string): ShownTheft | undefined {
    const theft = this.shown.get(sessionId)
    this.shown.delete(sessionId)
    if (this.shown.size === 0) {
      this.stopLoop?.()
      this.stopLoop = undefined
    }
    return theft
  }

  private cropOn(u: number, v: number): string {
    const plots = (this.parts.room.state as { plots?: PlotMap }).plots
    return plots?.get(`${u},${v}`)?.cropId ?? ''
  }

  /** Over the thief's name chip (their own screen shows no chip, the same place reads as over their head). */
  /** Just over the plant being taken (critic r2), so it is clear which one it is. */
  private barAt(notice: TheftNotice): { x: number; y: number } {
    const plot = this.plotCentre(notice.u, notice.v)
    return { x: plot.x, y: plot.y - THEFT_BAR.overPlant }
  }

  private plotCentre(u: number, v: number): { x: number; y: number } {
    const at = tileToWorld(u + 0.5, v + 0.5, vec2())
    return { x: at.x, y: at.y }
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

  /** The crop falls back from the bar onto its plant with a bounce and fades into it. */
  private dropBack(itemId: string, from: { x: number; y: number }, u: number, v: number): void {
    const plant = this.plotCentre(u, v)
    const icon = this.worldIcon(itemId, { x: from.x, y: from.y - THEFT_FEEL.dropBackRise })
    let landed = false
    this.parts.scene.tweens.chain({
      targets: icon,
      tweens: [
        {
          x: plant.x,
          y: plant.y,
          duration: THEFT_FEEL.dropBackMs,
          ease: 'Bounce.easeOut',
          // The first touch of the plant raises a puff of dust (critic r1).
          onUpdate: (tween) => {
            if (landed || tween.progress < THEFT_FEEL.dropBackFirstTouch) return
            landed = true
            this.parts.dust(plant)
            this.parts.crops.popAt(u, v)
          },
        },
        { alpha: 0, duration: THEFT_FEEL.fadeMs, onComplete: () => icon.destroy() },
      ],
    })
  }

  private worldIcon(itemId: string, at: { x: number; y: number }): Phaser.GameObjects.Image {
    return this.parts.scene.add
      .image(at.x, at.y, ICONS_KEY, iconFrame(this.parts.scene, itemId))
      .setScale(0.5)
      .setDepth(DEPTH.names + 2)
  }

  private destroy(): void {
    for (const theft of this.shown.values()) theft.bar.destroy()
    this.shown.clear()
    this.stopLoop?.()
    this.stopLoop = undefined
  }
}
