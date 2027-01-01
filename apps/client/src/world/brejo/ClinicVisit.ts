import type Phaser from 'phaser'
import {
  bedside,
  doctorAt,
  NPC,
  doorCentre,
  BREJO_MSG,
  type GameMap,
  type RescueMessage,
  type PaidRescue,
  tileToWorld,
  vec2,
  type Vec2,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import { CHARACTER_CYCLE } from '../../constants/character'
import { ACTION, DOOR_TARGET_PREFIX } from '../../constants/interaction'
import type { GameAudio } from '../../audio/GameAudio'
import type { Player } from '../../entities/Player'
import type { Interactable } from '../../interaction/Interactable'
import { ScreenSpace } from '../../farm/ScreenSpace'
import type { RemoteFarmers } from '../../net/RemoteFarmers'
import type { NpcNameContext } from '../../npcs/NpcFigure'
import type { NpcSpeech } from '../../npcs/NpcSpeech'
import { onRoomMessage } from '../../net/onRoomMessage'
import type { PlayerStore } from '../../state/PlayerStore'
import type { FarmHud } from '../../ui/FarmHud'
import { FlyingIcons, type ScreenPoint } from '../../ui/kit/FlyingIcons'
import { payFee } from '../../ui/kit/payCoins'
import { sendIfOpen } from '../../net/sendIfOpen'
import type { MapLoading } from '../../ui/MapLoading'
import type { WorldWalker } from '../WorldWalker'
import { DoctorCare } from './DoctorCare'
import { consultation, Wilso } from './Wilso'
import { prepareFocus } from './Submersion'

/** What the river's scene lends the clinic once the map is on show. */
export interface ClinicHost {
  room: Room
  player: Player
  walker: WorldWalker
  remote: RemoteFarmers
  speech: NpcSpeech
  audio: GameAudio
  store: PlayerStore
  hud: FarmHud
  /** Where the farmer stands now goes to the server at once. */
  reportPosition: () => void
  /** What Wilso needs to know to show his name. */
  npcNames: () => NpcNameContext
}

export class ClinicVisit {
  readonly doctor: Wilso
  private readonly people: Readonly<Vec2>[] = []
  private readonly sharpen?: ReturnType<typeof prepareFocus>
  private readonly space: ScreenSpace
  private readonly sill: Phaser.GameObjects.Image
  private readonly door
  private host?: ClinicHost
  care?: DoctorCare
  /** Waking up from a rescue, until Wilso has been paid and heard. */
  private waking: boolean
  constructor(
    private readonly scene: Phaser.Scene,
    map: GameMap,
    images: Phaser.GameObjects.Image[],
    private readonly rescue: RescueMessage | undefined,
  ) {
    this.waking = !!rescue
    this.door = map.doors[0]!
    this.sill = images.find((image) => image.name === 'quarto-soleira')!
    this.doctor = new Wilso(scene, map)
    this.space = new ScreenSpace(scene, map, () => this.doctor.sprite)
    // MapLoading reveals the scene while the last character textures finish loading.
    if (rescue) this.sharpen = prepareFocus(scene, true)
  }
  /** The farmer stays where they are, and taps on the world wait. */
  get blocked(): boolean {
    return this.waking || !!this.host?.speech.isOpen || !!this.care?.isBusy
  }
  /** Alone with the doctor: whoever else is in the room is not drawn over it. */
  get isPrivate(): boolean {
    return this.waking || !!this.care?.isTreating
  }
  waitForLook(loading: MapLoading) {
    return this.doctor.figure.waitForLook(loading)
  }
  arrive(host: ClinicHost) {
    this.host = host
    host.remote.keepNamesOff(this.doctor.figure)
    this.care = new DoctorCare({
      ...host,
      scene: this.scene,
      doctor: this.doctor,
      doctorOnScreen: () => this.doctorOnScreen(),
      toScreen: (world) => this.space.toScreen(world),
      say: (line) => this.say(line),
    })
    if (this.rescue) this.wake(this.rescue, host)
  }
  /** Runs after the other players are drawn. */
  update(deltaMs: number): void {
    this.doctor.walk(deltaMs)
    this.care?.update()
    this.lookAtPeople()
    this.doctor.draw()
    // Over the session's dark the tag would be the one thing seen.
    if (this.host) this.doctor.figure.showName(deltaMs, this.host.npcNames(), !!this.care?.isTreating)
  }
  /** He turns to whoever talks to him or comes close, by the rule of every NPC. */
  private lookAtPeople(): void {
    const { host, people } = this
    const { body } = this.doctor
    if (!host || this.care?.isWithPatient) return
    const { player, remote } = host
    const now = this.scene.time.now
    people.length = 0
    people.push(player.position)
    for (const figure of remote.figures.values()) people.push(figure.ground)
    if (this.blocked) body.attendTo(player.position, now)
    body.lookAtPeople(people, now, bedside)
  }
  private wake(rescue: RescueMessage, { room, player, audio, store, hud, speech }: ClinicHost) {
    const { scene } = this
    this.sharpen?.(1380)
    let requested = false
    let paid = false
    let dismissed = false
    const request = () => sendIfOpen(room, BREJO_MSG.readRescue, {})
    room.onReconnect(() => {
      if (requested && !paid) request()
    })
    onRoomMessage<PaidRescue>(room, BREJO_MSG.paidRescue, (reply) => {
      if (!requested || paid) return
      paid = true
      this.waking = !dismissed
      Object.assign(store.doc, reply.doc)
      delete store.doc.rescue
      store.changed()
      if (!reply.charge) return
      payFee({ flying: new FlyingIcons(scene), hud, audio }, reply.charge, () => this.doctorOnScreen())
    })
    player.startWork(CHARACTER_CYCLE.wake)
    scene.time.delayedCall(1270, () => {
      player.endWork()
      player.face(doctorAt.x, doctorAt.y)
    })
    scene.time.delayedCall(1640, () => {
      consultation(
        speech,
        rescue.charge,
        !!rescue.fromRiver,
        () => {
          if (requested) return
          requested = true
          request()
        },
        () => {
          dismissed = true
          this.waking = !paid
        },
      )
    })
  }

  /** Settles once the player has tapped the line away. */
  private say(line: string): Promise<void> {
    const { speech } = this.host!
    return new Promise((heard) => speech.sayInTurn({ npc: NPC.wilso, words: line, onDone: heard }))
  }
  private doctorOnScreen(): ScreenPoint {
    const { x, y } = this.doctor.sprite
    return this.space.toScreen({ x, y: y - this.doctor.figure.drawn.head })
  }

  exit(): Interactable {
    const tile = doorCentre(this.door)
    return {
      target: DOOR_TARGET_PREFIX + this.door.name,
      tile,
      anchor: tileToWorld(tile.x, tile.y, vec2()),
      actions: [ACTION.enter],
      outline: { images: [this.sill] },
    }
  }
}
