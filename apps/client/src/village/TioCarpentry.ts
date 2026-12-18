import type { Room } from '@colyseus/sdk'
import {
  CARPENTRY_LINES,
  REPAIR_REFUSAL,
  REPAIRS,
  VILLAGE_MSG,
  repairRefusalNumber,
  type OrderRepairRequest,
  type RepairId,
  type RepairResultReply,
  type Vec2,
} from '@ff2/shared'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { CARPENTRY_FEEL } from '../constants/carpentry'
import { COIN_ICON, FEEL } from '../constants/ui'
import { onRoomMessage } from '../net/onRoomMessage'
import { sendIfOpen } from '../net/sendIfOpen'
import type { PlayerStore } from '../state/PlayerStore'
import type { BagPanel } from '../ui/BagPanel'
import type { FlyingIcons, ScreenPoint } from '../ui/kit/FlyingIcons'
import { CarpentrySheet, type CostKind } from './CarpentrySheet'
import type { NpcTalk } from './NpcTalk'

export interface TioCarpentryParts {
  scene: Phaser.Scene
  room: Room
  store: PlayerStore
  bag: BagPanel
  audio: GameAudio
  flying: FlyingIcons
  talk: NpcTalk
  /** The réis pill's coin on the screen: paid coins leave from there. */
  coinsOnScreen: () => ScreenPoint
  /** The view glides so Tio stands above the sheet... */
  frameTio: () => void
  /** ...and back to the farmer when it closes for good. */
  unframe: () => void
  /** Where Tio walks off to, out of the village towards the farm (tiles), from where he stands. */
  pathOut: () => Vec2[]
  /** He walks it, only for this player, then is gone for the visit. */
  sendTioAway: (path: Vec2[]) => void
}

/** What flies for a paid cost: réis from the HUD's pill, wood and stone out of the Bolsa. */
const PAID_KINDS: readonly CostKind[] = ['reis', 'wood', 'stone', 'bars']
const FLYING_ICON: Readonly<Record<CostKind, string>> = {
  reis: COIN_ICON,
  wood: 'lenha',
  stone: 'pedra',
  bars: 'barra-cobre',
}

/**
 * Tio Cedinho's carpentry in Vila do Sino (#273): Consertos opens the CarpentrySheet; a row's plank asks the room
 * (`orderRepair`, the server decides, #446). On his yes the coins and materials fly out of the HUD into the row, the
 * sheet closes, he says a taking-a-job line and walks out of the village towards the farm (only this player sees him
 * go). On a no he says why.
 */
export class TioCarpentry {
  private readonly sheet: CarpentrySheet
  private busy = false
  private framed = false

  constructor(private readonly parts: TioCarpentryParts) {
    const { scene, room, bag, store, audio } = parts
    this.sheet = new CarpentrySheet(
      scene,
      () => bag.buttonCorner,
      (id) => audio.play(id),
      () => store.now(),
      (repair) => this.order(repair),
      () => this.closed(),
    )
    onRoomMessage<RepairResultReply>(room, VILLAGE_MSG.repairResult, (reply) => this.onResult(reply))
  }

  get isOpen(): boolean {
    return this.sheet.isOpen
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return this.sheet.owns(gameObject)
  }

  /** A row's plank on the screen (scripted checks). */
  plankCentre(repair: RepairId): ScreenPoint | undefined {
    return this.sheet.plankCentre(repair)
  }

  /** Opens the Consertos sheet, Tio framed above it. */
  open(): void {
    const { bag, store, frameTio } = this.parts
    if (bag.isOpen) bag.close()
    this.sheet.open(store.doc)
    this.framed = true
    frameTio()
  }

  private order(repair: RepairId): void {
    if (this.busy) return
    this.busy = true
    this.parts.audio.play(SOUND.tap)
    sendIfOpen(this.parts.room, VILLAGE_MSG.orderRepair, { repair } satisfies OrderRepairRequest)
  }

  private onResult(reply: RepairResultReply): void {
    const { store, audio, talk } = this.parts
    this.busy = false
    // Where the costs sit and what they were, read before the doc moves on.
    const level = (store.doc.repairs[reply.repair] ?? 0) + 1
    const paid = REPAIRS[reply.repair][level - 1]
    const targets = Object.fromEntries(
      PAID_KINDS.map((kind) => [kind, this.sheet.costCentre(reply.repair, kind)]),
    ) as Record<CostKind, ScreenPoint | undefined>
    if (reply.refusal) {
      const number = repairRefusalNumber(store.doc, reply.repair, reply.refusal)
      Object.assign(store.doc, reply.doc)
      store.changed()
      this.sheet.refresh(store.doc)
      this.sheet.pulseShort(reply.repair)
      audio.play(SOUND.denied)
      talk.say('cedinho', CARPENTRY_LINES.refusals[reply.refusal].replace('{n}', String(number ?? '')))
      if (reply.refusal === REPAIR_REFUSAL.away) this.close()
      return
    }
    Object.assign(store.doc, reply.doc)
    store.changed()
    this.payInto(
      {
        reis: paid?.reis ?? 0,
        wood: paid?.wood ?? 0,
        stone: paid?.stone ?? 0,
        bars: paid?.copperBars ?? 0,
      },
      targets,
      () => {
        this.parts.scene.time.delayedCall(CARPENTRY_FEEL.closeAfterMs, () => {
          this.close()
          audio.play(SOUND.buy)
          const line = CARPENTRY_LINES.taken[reply.line ?? 0] ?? CARPENTRY_LINES.taken[0]!
          talk.say('cedinho', line, () => this.parts.sendTioAway(this.parts.pathOut()))
        })
      },
    )
  }

  /** The paid réis fly from the HUD's pill and the materials out of the Bolsa, each into its cost on the row. */
  private payInto(
    amounts: Record<CostKind, number>,
    targets: Record<CostKind, ScreenPoint | undefined>,
    done: () => void,
  ): void {
    const { flying, audio, bag, coinsOnScreen } = this.parts
    const flights = PAID_KINDS.filter((kind) => amounts[kind] > 0 && targets[kind])
    let waiting = flights.length
    if (waiting === 0) return done()
    for (const kind of flights) {
      const count =
        kind === 'reis'
          ? Math.min(FEEL.maxCoinsFlying, Math.max(1, Math.round(amounts.reis / 1_000)))
          : Math.min(CARPENTRY_FEEL.maxMaterialsFlying, Math.max(1, Math.round(amounts[kind] / 10)))
      const from = kind === 'reis' ? coinsOnScreen() : bag.buttonMouth()
      const to = targets[kind]!
      let landed = 0
      flying.fly(
        FLYING_ICON[kind],
        from,
        () => to,
        count,
        () => {
          landed++
          audio.playInRow(kind === 'reis' ? SOUND.coin : SOUND.tap)
          if (landed < count) return
          waiting--
          if (waiting === 0) done()
        },
      )
    }
  }

  private close(): void {
    this.sheet.close()
  }

  /** The sheet is gone (closed here, or by its X or the dim): the view goes back to the farmer. */
  private closed(): void {
    if (this.framed) {
      this.framed = false
      this.parts.unframe()
    }
  }
}
