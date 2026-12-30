import {
  FARM_MSG,
  luckOutlook,
  LUCK_REFUSAL,
  vec2,
  type FarmRoomView,
  type LuckOutlook,
  type LuckRefused,
  type LuckRequest,
  type UsePlace,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import type { ChoreTaps } from '../chores/ChoreTaps'
import type { Errand } from '../chores/Errand'
import type { FarmerChores } from '../chores/FarmerChores'
import { SOUND } from '../constants/audio'
import { HAND_POINT } from '../constants/character'
import { ACTION } from '../constants/interaction'
import { LUCK_ICON, LUCK_REFUSAL_FALLBACK, LUCK_REFUSAL_TEXT, LUCK_THROW } from '../constants/luck'
import type { Player } from '../entities/Player'
import type { Interactable } from '../interaction/Interactable'
import { onRoomMessage } from '../net/onRoomMessage'
import { sendIfOpen } from '../net/sendIfOpen'
import type { GameFeedback } from '../state/GameFeedback'
import type { PlayerStore } from '../state/PlayerStore'
import type { Toast } from '../ui/kit/Toast'
import type { WorldWalker } from '../world/WorldWalker'
import type { FarmSession } from './FarmSession'
import type { PowderThrow } from './PowderThrow'
import type { WorkEffects } from './WorkEffects'

const CELL_CENTRE = 0.5

/** A friend's plant that good luck powder may go on. */
export interface LuckyPlant {
  readonly key: string
  readonly request: LuckRequest
  readonly place: UsePlace
  /** Still growing, with none on it yet. */
  isReady(): boolean
  picture(): Phaser.GameObjects.Image | undefined
  tapped(): Interactable
}

export interface LuckErrandParts {
  scene: Phaser.Scene
  room: Room
  chores: FarmerChores
  taps: Pick<ChoreTaps, 'offered'>
  store: Pick<PlayerStore, 'doc' | 'now'>
  session: Pick<FarmSession, 'reportPosition'>
  player: Player
  walker: Pick<WorldWalker, 'stopFollowing'>
  effects: WorkEffects
  powder: Pick<PowderThrow, 'throwOn'>
  audio: Pick<GameAudio, 'play'>
  toast: Pick<Toast, 'show'>
  feedback: Pick<GameFeedback, 'emit'>
}

/** Refusals that hold for the whole farm until midnight: the disc under the energy bar tells of them too. */
const LIMITS: ReadonlySet<string> = new Set([LUCK_REFUSAL.friendLimit, LUCK_REFUSAL.farmLimit])

/**
 * The good luck powder a visitor throws on a friend's plants (#359): each one joins the farmer's queue as every other
 * action does. He walks to the plant and throws; the room is asked as the powder leaves his hands, and judges it.
 */
export class LuckErrands {
  /** The throw he is at: the powder still in his hands, or on its way. */
  private throwing:
    | {
        swishes: Phaser.Time.TimerEvent
        leaves: Phaser.Time.TimerEvent
        ends: Phaser.Time.TimerEvent
        isThrown: boolean
      }
    | undefined

  constructor(private readonly parts: LuckErrandParts) {
    const { room, scene } = parts
    const stop = onRoomMessage<LuckRefused>(room, FARM_MSG.luckRefused, ({ refusal }) => this.refused(refusal))
    scene.events.once('shutdown', stop)
  }

  /** 'Jogar pozinho' was chosen: he goes at once when he has nothing to do, else it waits its turn. */
  tell(plant: LuckyPlant): void {
    const { chores, walker } = this.parts
    const { left, block } = this.outlook()
    if (block) return this.refused(block)
    const errand = this.errandFor(plant)
    if (this.stillToThrow >= left) {
      chores.sayFull({ kind: 'errand', errand })
      return this.refused(LUCK_REFUSAL.friendLimit)
    }
    walker.stopFollowing()
    chores.addErrand(errand)
  }

  /** What a tap on the plant offers: the powder or, once he was told to, what any other thing in his queue does. */
  target(plant: LuckyPlant): Interactable {
    const { chores, taps } = this.parts
    const tapped = plant.tapped()
    const choreId = chores.onErrand(plant.key)?.id
    return (choreId !== undefined && taps.offered({ ...tapped, choreId })) || tapped
  }

  /** Told and not thrown yet: what left his hands is in the day's count already. */
  private get stillToThrow(): number {
    return this.parts.chores.errandsOf(ACTION.wishLuck) - (this.throwing?.isThrown ? 1 : 0)
  }

  /** What this visitor may still throw here today. */
  private outlook(): LuckOutlook {
    const { room, store } = this.parts
    const { luckReceived = 0 } = room.state as FarmRoomView
    return luckOutlook(store.doc.steal.visit?.ownerId ?? '', luckReceived, store.doc, store.now())
  }

  private errandFor(plant: LuckyPlant): Errand {
    return {
      key: plant.key,
      place: plant.place,
      action: ACTION.wishLuck,
      leavesView: true,
      use: () => this.throwOn(plant.request),
      picture: () => plant.picture(),
      tapped: () => plant.tapped(),
      stands: () => plant.isReady(),
      isGoingOn: () => this.isThrowing,
      letGo: () => this.stop(),
    }
  }

  /** A step ends the throw: powder still in his hands stays there. */
  private get isThrowing(): boolean {
    if (this.throwing && !this.parts.player.isDoing(LUCK_THROW.cycle)) this.stop()
    return this.throwing !== undefined
  }

  private throwOn({ u, v }: LuckRequest): void {
    const { scene, player, session, effects, audio } = this.parts
    const at = vec2(u + CELL_CENTRE, v + CELL_CENTRE)
    player.face(at.x, at.y)
    // The room judges his reach by where he stands.
    session.reportPosition(player.position, player.facing, false)
    player.startWork(LUCK_THROW.cycle)
    effects.holdIn(
      LUCK_THROW.inHands,
      () => (player.isDoing(LUCK_THROW.cycle) ? player.pointOf(HAND_POINT) : undefined),
      () => player.sprite.depth,
      LUCK_THROW.impactMs,
    )
    const { impactMs, swish } = LUCK_THROW
    this.throwing = {
      swishes: scene.time.delayedCall(impactMs - swish.leadMs, () => audio.play(swish.sound)),
      leaves: scene.time.delayedCall(LUCK_THROW.impactMs, () => this.leavesHands({ u, v })),
      ends: scene.time.delayedCall(LUCK_THROW.ms, () => this.stop()),
      isThrown: false,
    }
  }

  private leavesHands({ u, v }: LuckRequest): void {
    const { room, player, powder, audio } = this.parts
    if (!this.isThrowing || !sendIfOpen(room, FARM_MSG.throwLuck, { u, v } satisfies LuckRequest)) return
    this.throwing!.isThrown = true
    powder.throwOn(player, u, v)
    audio.play(LUCK_THROW.sound)
  }

  private stop(): void {
    if (!this.throwing) return
    this.throwing.swishes.remove()
    this.throwing.leaves.remove()
    this.throwing.ends.remove()
    this.throwing = undefined
    if (this.parts.player.isDoing(LUCK_THROW.cycle)) this.parts.player.endWork()
  }

  private refused(refusal: string): void {
    const { audio, toast, feedback } = this.parts
    audio.play(SOUND.denied)
    toast.show(LUCK_REFUSAL_TEXT[refusal] ?? LUCK_REFUSAL_FALLBACK, LUCK_ICON)
    if (LIMITS.has(refusal)) feedback.emit('luckRefused', {})
  }
}
