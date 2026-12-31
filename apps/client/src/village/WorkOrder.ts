import type { Room } from '@colyseus/sdk'
import {
  CARPENTRY_LINES,
  checkPlannedBuild,
  FARM_REFUSAL,
  hasPlaceToChoose,
  isBarnBuildId,
  MATERIAL_ID,
  PLACED_BUILDS,
  REPAIR_ID,
  REPAIR_REFUSAL,
  REPAIRS,
  VILLAGE_MSG,
  type BuildResultReply,
  type OrderBuildRequest,
  type PlacementRefusal,
  type PlannedBuildId,
  type Vec2,
} from '@ff2/shared'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { MOVE_REASON } from '../constants/edit'
import { BAG_FULL_NOTE, WOOD_SHEET } from '../constants/ui'
import { PlaceWork, PLACE_WORK_SOUNDS } from '../edit/PlaceWork'
import { FarmPicture } from '../farm/FarmPicture'
import { openMapViewer, type OpenViewer } from '../mapViewer/openMapViewer'
import { onRoomMessage } from '../net/onRoomMessage'
import { sendIfOpen } from '../net/sendIfOpen'
import type { PlayerStore } from '../state/PlayerStore'
import type { BagPanel } from '../ui/BagPanel'
import type { ScreenPoint } from '../ui/kit/FlyingIcons'
import type { PaperNote } from '../ui/kit/PaperNote'
import type { CostKind } from './CarpentrySheet'
import type { NpcTalk } from './NpcTalk'

export interface WorkOrderParts {
  scene: Phaser.Scene
  room: Room
  store: PlayerStore
  bag: BagPanel
  audio: GameAudio
  talk: NpcTalk
  /** Something short is missing: said on a paper by the Bolsa. */
  notice: PaperNote
  /** The connection fell: the village under the farm says so. */
  isConnectionDown: () => boolean
  closeSheet: () => void
  /** Tio takes the job: he stays to be paid, until `takeJob` sees him off. */
  keepTio: () => void
  /** The pay goes into `target` (into his hands with none), then he says his line and sets off. */
  takeJob: (paid: Record<CostKind, number>, target?: ScreenPoint, line?: number) => void
}

function costsOf(what: PlannedBuildId): Record<CostKind, number> {
  if (what === REPAIR_ID.estacao) {
    const { reis, wood, stone, copperBars = 0 } = REPAIRS[what][0]!
    return { reis, wood, stone, bars: copperBars }
  }
  const { reis } = PLACED_BUILDS[what]
  const materials: Partial<Record<string, number>> = PLACED_BUILDS[what].materials
  return { reis, wood: materials[MATERIAL_ID.lenha] ?? 0, stone: materials[MATERIAL_ID.pedra] ?? 0, bars: 0 }
}

/** Something wrong with the spot itself; Tio at work somewhere else is not. */
const isAboutPlace = (reason: string): reason is PlacementRefusal =>
  reason !== FARM_REFUSAL.workBusy && Object.hasOwn(MOVE_REASON, reason)

/**
 * A new building ordered from Tio Cedinho without leaving the village (Lucas 2026-12-31): the view goes to the owner's
 * farm, they show where it goes and pay with the check, the view comes back and Tio sets off. What only grows where it
 * stands has no place to choose: he takes it right there.
 */
export class WorkOrder {
  private viewer?: OpenViewer
  private picker?: PlaceWork
  private isWaiting = false
  private orderFrom?: ScreenPoint

  constructor(private readonly parts: WorkOrderParts) {
    onRoomMessage<BuildResultReply>(parts.room, VILLAGE_MSG.buildResult, (reply) => this.onResult(reply))
  }

  /** The farm is on show, or an answer is on its way. */
  get isBusy(): boolean {
    return !!this.viewer || this.isWaiting
  }

  get isShowingFarm(): boolean {
    return !!this.viewer
  }

  /** Scripted checks: the work in hand over the farm. */
  get preview() {
    return this.picker?.preview
  }

  update(): void {
    if (!this.viewer || !this.parts.isConnectionDown()) return
    this.viewer.cut()
    this.forget()
    this.isWaiting = false
  }

  start(what: PlannedBuildId, from: ScreenPoint): void {
    if (this.isBusy) return
    const { store, audio, notice, bag, closeSheet, scene } = this.parts
    const issue = checkPlannedBuild(store.doc, what)
    if (issue) {
      const isShortOfMoney = issue === FARM_REFUSAL.notEnoughMoney
      audio.play(SOUND.denied)
      notice.show(
        isShortOfMoney ? 'Faltam réis' : 'Faltam materiais',
        isShortOfMoney ? 'moeda' : 'lenha',
        bag.buttonCentre(),
        BAG_FULL_NOTE.holdMs,
      )
      return
    }
    if (!hasPlaceToChoose(what)) {
      this.orderFrom = from
      if (this.send(what, null)) bag.awaitTrade()
      return
    }
    closeSheet()
    this.isWaiting = true
    scene.time.delayedCall(WOOD_SHEET.motion.closeMs, () => {
      this.isWaiting = false
      if (!this.parts.isConnectionDown()) this.showFarm(what)
    })
  }

  private showFarm(what: PlannedBuildId): void {
    const { scene, store } = this.parts
    const picture = new FarmPicture(store)
    this.viewer = openMapViewer(scene, {
      place: picture,
      sounds: PLACE_WORK_SOUNDS,
      choose: (stage) =>
        (this.picker = new PlaceWork({
          stage,
          what,
          farm: () => picture.farm,
          confirm: (position) => this.send(what, position),
          cancel: () => this.goBack(),
        })),
    })
  }

  private send(what: PlannedBuildId, position: Vec2 | null): boolean {
    this.isWaiting = sendIfOpen(this.parts.room, VILLAGE_MSG.orderBuild, { what, position } satisfies OrderBuildRequest)
    return this.isWaiting
  }

  private goBack(then?: () => void): void {
    this.viewer?.close(() => {
      this.forget()
      then?.()
    })
  }

  private forget(): void {
    this.viewer = undefined
    this.picker = undefined
  }

  private onResult(reply: BuildResultReply): void {
    const { store, bag, keepTio, takeJob } = this.parts
    const { picker, orderFrom } = this
    this.isWaiting = false
    this.orderFrom = undefined
    if (reply.refusal) return this.refused(reply.what, reply.refusal, reply.doc)
    keepTio()
    Object.assign(store.doc, reply.doc)
    const taken = () => {
      store.changed()
      takeJob(costsOf(reply.what), orderFrom, reply.line)
    }
    if (!picker) {
      taken()
      bag.refresh()
      return
    }
    picker.land(() => this.goBack(taken))
  }

  private refused(
    what: PlannedBuildId,
    refusal: NonNullable<BuildResultReply['refusal']>,
    doc: BuildResultReply['doc'],
  ) {
    const { store, bag, audio, talk, closeSheet } = this.parts
    Object.assign(store.doc, doc)
    if (this.picker && isAboutPlace(refusal)) return this.picker.refuse(refusal)
    const speak = () => {
      audio.play(SOUND.denied)
      talk.say('cedinho', this.lineFor(what, refusal))
    }
    if (this.viewer)
      return this.goBack(() => {
        store.changed()
        speak()
      })
    store.changed()
    bag.tradeRefused()
    bag.refresh()
    speak()
    if (refusal === REPAIR_REFUSAL.away) closeSheet()
  }

  private lineFor(what: PlannedBuildId, refusal: NonNullable<BuildResultReply['refusal']>): string {
    const { refusals, noRoom, materials } = CARPENTRY_LINES
    if (refusal === FARM_REFUSAL.workBusy) return refusals[REPAIR_REFUSAL.busy]
    if (refusal === REPAIR_REFUSAL.away) return refusals[REPAIR_REFUSAL.away]
    if (isAboutPlace(refusal)) return isBarnBuildId(what) ? noRoom.barn : noRoom.coop
    if (refusal === FARM_REFUSAL.notEnoughMoney) return refusals[REPAIR_REFUSAL.coins]
    if (refusal === FARM_REFUSAL.notEnoughItems) return materials
    const { nivel } = what === REPAIR_ID.estacao ? REPAIRS[what][0]! : PLACED_BUILDS[what]
    const isTooSoon = this.parts.store.doc.progress.level < nivel
    return refusals[isTooSoon ? REPAIR_REFUSAL.level : REPAIR_REFUSAL.done].replace('{n}', String(nivel))
  }
}
