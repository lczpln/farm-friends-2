import Phaser from 'phaser'
import {
  bedside,
  doctorAt,
  doorCentre,
  BREJO_MSG,
  type GameMap,
  type CharacterBody,
  type RescueMessage,
  type PaidRescue,
  tileToWorld,
  vec2,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import { CHARACTER_CYCLE } from '../../constants/character'
import { ACTION, DOOR_TARGET_PREFIX } from '../../constants/interaction'
import { NPC_TALK_OVER_BAG } from '../../constants/village'
import type { GameAudio } from '../../audio/GameAudio'
import { Player } from '../../entities/Player'
import type { Interactable } from '../../interaction/Interactable'
import { ScreenSpace } from '../../farm/ScreenSpace'
import { onRoomMessage } from '../../net/onRoomMessage'
import type { PlayerStore } from '../../state/PlayerStore'
import type { FarmHud } from '../../ui/FarmHud'
import { FlyingIcons } from '../../ui/kit/FlyingIcons'
import { payFee } from '../../ui/kit/payCoins'
import { sendIfOpen } from '../../net/sendIfOpen'
import type { MapLoading } from '../../ui/MapLoading'
import { consultation, wilso, wilsoHead } from './Wilso'
import { prepareFocus } from './Submersion'

export class ClinicVisit {
  readonly doctor: Player
  private speech?: ReturnType<typeof consultation>
  private portrait?: ReturnType<typeof wilsoHead>
  private readonly sharpen?: ReturnType<typeof prepareFocus>
  private readonly space: ScreenSpace
  private readonly sill: Phaser.GameObjects.Image
  private readonly door
  blocked: boolean
  constructor(
    private readonly scene: Phaser.Scene,
    map: GameMap,
    images: Phaser.GameObjects.Image[],
    private readonly rescue: RescueMessage | undefined,
  ) {
    this.blocked = !!rescue
    this.door = map.doors[0]!
    this.sill = images.find((image) => image.name === 'quarto-soleira')!
    this.doctor = new Player(scene, vec2(doctorAt.x, doctorAt.y), map.collision, wilso, {})
    this.doctor.face(bedside.x, bedside.y)
    this.space = new ScreenSpace(scene, map, () => this.doctor.sprite)
    if (rescue) {
      // MapLoading reveals the scene while the last character textures finish loading.
      this.sharpen = prepareFocus(scene, true)
      this.portrait = wilsoHead(scene)
    }
  }
  waitForLook(loading: MapLoading) {
    return this.doctor.waitForLook(loading)
  }
  arrive(
    room: Room,
    player: Player,
    body: CharacterBody,
    audio: GameAudio,
    store: PlayerStore,
    hud: FarmHud,
    bottom: () => number,
  ) {
    const rescue = this.rescue
    if (!rescue) return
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
      this.blocked = !dismissed
      Object.assign(store.doc, reply.doc)
      delete store.doc.rescue
      store.changed()
      if (!reply.charge) return
      payFee({ flying: new FlyingIcons(scene), hud, audio }, reply.charge, () => {
        const { x, y } = this.doctor.sprite
        return this.space.toScreen({ x, y: y - this.doctor.headAboveFoot })
      })
    })
    player.startWork(CHARACTER_CYCLE.wake)
    scene.time.delayedCall(1270, () => {
      player.endWork()
      player.face(doctorAt.x, doctorAt.y)
    })
    scene.time.delayedCall(1640, () => {
      this.speech = consultation(
        scene,
        audio,
        bottom(),
        this.portrait!,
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
          this.blocked = !paid
          this.speech = undefined
        },
      )
    })
    const resize = () => {
      this.speech?.container.setX(Math.round(scene.scale.width / 2))
      this.speech?.setBottom(bottom() - NPC_TALK_OVER_BAG)
    }
    scene.scale.on(Phaser.Scale.Events.RESIZE, resize)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.scale.off(Phaser.Scale.Events.RESIZE, resize))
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
