import Phaser from 'phaser'
import {
  bedside,
  doctorAt,
  facingTowards,
  NpcAttention,
  doorCentre,
  BREJO_MSG,
  CollisionGrid,
  type GameMap,
  type CharacterBody,
  type RescueMessage,
  type PaidRescue,
  tileToWorld,
  vec2,
  type Vec2,
  WILSO_LOOK,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import { CHARACTER_CYCLE } from '../../constants/character'
import { ACTION, DOOR_TARGET_PREFIX } from '../../constants/interaction'
import { NPC_TALK_OVER_BAG } from '../../constants/village'
import type { GameAudio } from '../../audio/GameAudio'
import { Player } from '../../entities/Player'
import type { Interactable } from '../../interaction/Interactable'
import { ScreenSpace } from '../../farm/ScreenSpace'
import type { RemoteFarmers } from '../../net/RemoteFarmers'
import { onRoomMessage } from '../../net/onRoomMessage'
import type { PlayerStore } from '../../state/PlayerStore'
import type { DialogBox } from '../../ui/DialogBox'
import type { FarmHud } from '../../ui/FarmHud'
import { FlyingIcons, type ScreenPoint } from '../../ui/kit/FlyingIcons'
import { payFee } from '../../ui/kit/payCoins'
import { sendIfOpen } from '../../net/sendIfOpen'
import type { MapLoading } from '../../ui/MapLoading'
import type { WorldWalker } from '../WorldWalker'
import { DoctorCare } from './DoctorCare'
import { consultation, wilsoBox, wilsoHead } from './Wilso'
import { prepareFocus } from './Submersion'

/** What the river's scene lends the clinic once the map is on show. */
export interface ClinicHost {
  room: Room
  player: Player
  walker: WorldWalker
  remote: RemoteFarmers
  body: CharacterBody
  audio: GameAudio
  store: PlayerStore
  hud: FarmHud
  /** Where the farmer stands now goes to the server at once. */
  reportPosition: () => void
  bottom: () => number
}

export class ClinicVisit {
  readonly doctor: Player
  private speech?: DialogBox
  private readonly attention = new NpcAttention()
  private readonly people: Readonly<Vec2>[] = []
  private portrait: ReturnType<typeof wilsoHead>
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
    // His only walk is his round of the stretcher, by a gap narrower than the furniture's cells leave.
    const open = new CollisionGrid(map.widthTiles, map.heightTiles)
    this.doctor = new Player(scene, vec2(doctorAt.x, doctorAt.y), open, WILSO_LOOK, {})
    this.doctor.face(bedside.x, bedside.y)
    this.space = new ScreenSpace(scene, map, () => this.doctor.sprite)
    // MapLoading reveals the scene while the last character textures finish loading.
    if (rescue) this.sharpen = prepareFocus(scene, true)
    this.portrait = wilsoHead(scene)
  }
  /** The farmer stays where they are, and taps on the world wait. */
  get blocked(): boolean {
    return this.waking || !!this.speech || !!this.care?.isBusy
  }
  /** Alone with the doctor: whoever else is in the room is not drawn over it. */
  get isPrivate(): boolean {
    return this.waking || !!this.care?.isTreating
  }
  waitForLook(loading: MapLoading) {
    return this.doctor.waitForLook(loading)
  }
  arrive(host: ClinicHost) {
    this.host = host
    this.doctor.sprite.setInteractive()
    this.care = new DoctorCare({
      ...host,
      scene: this.scene,
      doctor: this.doctor,
      doctorOnScreen: () => this.doctorOnScreen(),
      toScreen: (world) => this.space.toScreen(world),
      say: (line) => this.say(line),
    })
    const resize = () => {
      this.speech?.container.setX(Math.round(this.scene.scale.width / 2))
      this.speech?.setBottom(this.speechBottom)
    }
    this.scene.scale.on(Phaser.Scale.Events.RESIZE, resize)
    this.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
      this.scene.scale.off(Phaser.Scale.Events.RESIZE, resize),
    )
    if (this.rescue) this.wake(this.rescue, host)
  }
  /** Runs after the other players are drawn. */
  update(deltaMs: number): void {
    this.doctor.update(deltaMs, 0, 0)
    this.care?.update()
    this.lookAtPeople()
  }
  /** He turns to whoever talks to him or comes close, by the rule of every NPC. */
  private lookAtPeople(): void {
    const { host, doctor, people, attention } = this
    if (!host || this.care?.isWithPatient) return
    const { player, remote } = host
    const now = this.scene.time.now
    people.length = 0
    people.push(player.position)
    for (const figure of remote.figures.values()) people.push(figure.ground)
    if (this.blocked) attention.talkTo(player.position, now)
    const facing = facingTowards(doctor.position, attention.lookFrom(doctor.position, people, now) ?? bedside, 'down')
    if (facing !== doctor.facing) doctor.turnTo(facing)
  }
  /** Whether a tapped object belongs to what he says. */
  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return this.speech?.owns(gameObject) ?? false
  }

  private wake(rescue: RescueMessage, { room, player, audio, store, hud, body }: ClinicHost) {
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
      const box = this.openBox()
      consultation(
        box,
        rescue.charge,
        !!rescue.fromRiver,
        body,
        () => {
          if (requested) return
          requested = true
          request()
        },
        () => {
          dismissed = true
          this.waking = !paid
          this.closeBox(box)
        },
      )
    })
  }

  private get speechBottom(): number {
    return this.host!.bottom() - NPC_TALK_OVER_BAG
  }
  private openBox(): DialogBox {
    this.speech = wilsoBox(this.scene, this.host!.audio, this.speechBottom, this.portrait)
    return this.speech
  }
  private closeBox(box: DialogBox): void {
    box.container.destroy()
    this.speech = undefined
  }
  /** Settles once the player has tapped the line away. */
  private say(line: string): Promise<void> {
    const box = this.openBox()
    return new Promise((heard) =>
      box.say([line], () => {
        this.closeBox(box)
        heard()
      }),
    )
  }
  private doctorOnScreen(): ScreenPoint {
    const { x, y } = this.doctor.sprite
    return this.space.toScreen({ x, y: y - this.doctor.headAboveFoot })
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
