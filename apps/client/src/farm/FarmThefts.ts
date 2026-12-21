import Phaser from 'phaser'
import {
  FARM_MSG,
  itemInfo,
  THEFT_REFUSAL,
  THEFT_EVENT,
  tileToWorld,
  vec2,
  type Vec2,
  type PlotView,
  type TheftNotice,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { DEPTH } from '../constants/depth'
import { ICONS_KEY } from '../constants/entry'
import {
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
import { TheftChase, THEFT_FACE_HEIGHT } from './TheftChase'
import { GuardDog } from './GuardDog'
import { TheftBar } from './TheftBar'
import { canTakeFrom } from './theftRules'

type PlotMap = { get(key: string): PlotView | undefined }

export interface FarmTheftsParts {
  position: () => Vec2
  walk: (x: number, y: number) => boolean
  walking: () => boolean
  clear: (a: Vec2, b: Vec2) => boolean
  stop: () => void
  blocked: () => boolean
  doghouse: Phaser.GameObjects.Image | undefined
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
 * the tense loop; the thief sees the unit pop out and fly into their Bolsa with its stars; the owner's tap starts a chase. Catching
 * the thief interrupts the bar or recovers the latest completed unit. The server decides; this only shows.
 */
export class FarmThefts {
  private readonly shown = new Map<string, ShownTheft>()
  private stopLoop: (() => void) | undefined
  readonly chase: TheftChase

  private readonly dog?: GuardDog
  constructor(private readonly parts: FarmTheftsParts) {
    this.chase = new TheftChase(parts)
    if (parts.doghouse) this.dog = new GuardDog(parts.scene, parts.doghouse, parts.audio)
    const unsubscribe = onRoomMessage<TheftNotice>(parts.room, FARM_MSG.theft, (notice) => this.heard(notice))
    parts.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      unsubscribe()
      this.destroy()
    })
  }

  /** The visitor's 'Pegar', standing by the plot: the server starts the bar (or says why not). */
  request(u: number, v: number): void {
    this.parts.room.send(FARM_MSG.steal, { u, v })
  }

  /** Whether this visitor may offer 'Pegar' on (u, v) now. */
  canTake(u: number, v: number): boolean {
    return !this.parts.owner && canTakeFrom(this.parts.room.state, u, v)
  }

  /** Whether a bar is filling now (scripted checks). */
  get taking(): number {
    return this.shown.size
  }

  update(): void {
    this.chase.update()
    this.dog?.update((this.parts.room.state as { farmers?: Map<string, unknown> }).farmers?.size ?? 0)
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
    if (this.dog?.active) {
      this.dog.warn(this.parts.footOf(notice.sessionId) ?? this.plotCentre(notice.u, notice.v))
      if (this.parts.owner) this.parts.toast.show(THEFT_TEXT.dogAlert, 'cachorro-latido')
    }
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
    this.chase.cancel(notice.sessionId)
    const { audio, toast } = this.parts
    audio.play(SOUND.theftCaught)
    if (theft) {
      theft.bar.break()
      if (theft.itemId) this.dropBack(theft.itemId, theft.bar.iconPoint, notice.u, notice.v)
    }
    if (mine) toast.showCooldown(THEFT_TEXT.caughtThief, cooldown(notice.waitMs), THEFT_ICON)
    else if (this.parts.owner) {
      const foot = this.parts.footOf(notice.sessionId)
      const at = this.parts.toScreen(foot ?? this.plotCentre(notice.u, notice.v))
      if (notice.recovered === 'full') {
        this.parts.feedback.emit('bagFull', { screenX: at.x, screenY: at.y - THEFT_FACE_HEIGHT - 16 })
        return
      }
      if (notice.recovered === 'bag' && notice.itemId && notice.qty) {
        // Fly once from the visitor's hands, only after the server actually credited our bag.
        const hands = foot ? this.parts.toScreen({ x: foot.x, y: foot.y - THEFT_FEEL.thiefHeadAbove / 2 }) : at
        this.parts.feedback.emit('collected', {
          iconId: notice.itemId,
          screenX: hands.x,
          screenY: hands.y,
          trail: true,
        })
        toast.show(THEFT_TEXT.recovered(notice.qty, itemInfo(notice.itemId)!.name), notice.itemId)
        return
      }
      toast.show(THEFT_TEXT.caughtOwner(notice.name), THEFT_ICON)
    }
  }

  private refused(notice: TheftNotice): void {
    if (notice.refusal === THEFT_REFUSAL.bagFull) {
      const at = this.parts.toScreen(this.plotCentre(notice.u, notice.v))
      this.parts.feedback.emit('bagFull', { screenX: at.x, screenY: at.y })
      return
    }
    this.parts.audio.play(SOUND.denied)
    const reason = notice.refusal
    if (
      reason === THEFT_REFUSAL.caught ||
      reason === THEFT_REFUSAL.thiefLimit ||
      reason === THEFT_REFUSAL.victimLimit
    ) {
      const text =
        reason === THEFT_REFUSAL.caught
          ? 'Já te pegaram aqui!'
          : reason === THEFT_REFUSAL.thiefLimit
            ? THEFT_TEXT.missed
            : THEFT_TEXT.farmLimit
      this.parts.toast.showCooldown(text, cooldown(notice.waitMs), THEFT_ICON)
      return
    }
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

  /** Keep the plot's bar above the mask and name when the farmer stands on the crop. */
  private barAt(notice: TheftNotice): { x: number; y: number } {
    const plot = this.plotCentre(notice.u, notice.v)
    const foot = this.parts.footOf(notice.sessionId)
    const y = plot.y - THEFT_BAR.overPlant
    return { x: plot.x, y: foot ? Math.min(y, foot.y - THEFT_FACE_HEIGHT - 42) : y }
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
    this.chase.destroy()
    for (const theft of this.shown.values()) theft.bar.destroy()
    this.shown.clear()
    this.stopLoop?.()
    this.stopLoop = undefined
  }
}

function cooldown(waitMs = 0): string {
  const minutes = Math.max(1, Math.ceil(waitMs / 60000))
  const hours = Math.floor(minutes / 60)
  return (hours ? hours + ' h ' : '') + (minutes % 60) + ' min.'
}
