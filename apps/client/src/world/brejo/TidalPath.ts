import Phaser from 'phaser'
import {
  BREJO_CROSSING,
  BREJO_GATHER_ENERGY,
  BREJO_LARVAE_QTY,
  BREJO_MSG,
  FARM_REFUSAL,
  brejoTideAt,
  deckGrid,
  onRiverCrossing,
  riverGrid,
  riverOpen,
  tideFront,
  vec2,
  worldToTile,
  type BrejoGathered,
  type GameMap,
  type Vec2,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type { GameAudio } from '../../audio/GameAudio'
import { nextCallGapMs, pickCall } from '../../audio/ambientCalls'
import { farmSounds, SOUND } from '../../constants/audio'
import { ACTION, ACTION_LABELS } from '../../constants/interaction'
import { WILD_SWING } from '../../constants/wilds'
import type { Player } from '../../entities/Player'
import { XpTally } from '../../farm/XpTally'
import type { createRiverFeedback } from '../../farm/riverFeedback'
import type { ActionBubbles } from '../../interaction/ActionBubbles'
import type { Interactable } from '../../interaction/Interactable'
import { groundTarget, nearbyPixel } from '../../interaction/Interactions'
import { onRoomMessage } from '../../net/onRoomMessage'
import type { PositionReporter } from '../../net/PositionReporter'
import { sendIfOpen } from '../../net/sendIfOpen'
import type { PlayerStore } from '../../state/PlayerStore'
import type { EdgePin, FreeBand } from '../../ui/EdgePin'
import { pieceCoversPoint } from '../pieceOpacity'
import type { PaintedWater } from '../water/PaintedWater'
import type { WorldWalker } from '../WorldWalker'
import { BankLeap, isInTheWater } from './BankLeap'
import { bridgeIcon, CrossingPin, frogDoor, frogIcon, marshExit, riverTap } from './CrossingPin'
import { Habitat } from './Habitat'
import { centre, deckRise, edge, marshGate, pad, riverGate } from './land'
import { RiverCrossing } from './RiverCrossing'
import { plankClearedMs } from './floodFinish'
import { Submersion, prepareFocus } from './Submersion'

interface PathParts extends ReturnType<typeof createRiverFeedback> {
  scene: Phaser.Scene
  marsh: boolean
  store: PlayerStore
  room: Room
  map: GameMap
  audio: GameAudio
  player: Player
  walker: WorldWalker
  bubbles: ActionBubbles
  reporter: PositionReporter
  water?: PaintedWater
  pins: readonly (EdgePin | undefined)[]
  band: FreeBand
  close: () => void
  rescue: () => void
}
/** The public river and marsh share the room clock, not a deadline local to a single visit. */
export class TidalPath {
  private tide
  private readonly bank
  private readonly crossing?: RiverCrossing
  private readonly habitat?: Habitat
  private readonly pin: CrossingPin
  private grid = ''
  private working = false
  private entering = false
  private tideTime: number
  private sinking?: Submersion
  private leap?: BankLeap
  constructor(private readonly parts: PathParts) {
    const { scene, store, map, marsh, room, water, walker, player, audio, pins, band } = parts
    this.bank = map.collision
    this.tideTime = store.now()
    this.tide = brejoTideAt(this.tideTime)
    if (water) {
      if (!marsh) this.crossing = new RiverCrossing(scene, water)
      this.habitat = new Habitat(scene, marsh ? 'brejo' : 'rio', water)
    }
    if (!marsh && !riverOpen(this.tide) && store.doc.brejoEnteredAt === undefined)
      this.leap = BankLeap.of(scene, player, this.bank, audio)
    this.pin = new CrossingPin(scene, marsh, pins, band, (point) => {
      if (this.blocked || !this.gateOpen(this.tide)) return
      audio.play(SOUND.tap)
      walker.lookAt(point.x, point.y)
    })
    if (marsh) {
      const calls = farmSounds('mata').day.calls
      audio.load(calls.ids)
      const nextBird = () => {
        scene.time.delayedCall(nextCallGapMs(calls, Math.random()), () => {
          if (this.sinking) return
          if (this.birdsCalling) audio.play(pickCall(calls, Math.random()))
          nextBird()
        })
      }
      nextBird()
      onRoomMessage<BrejoGathered>(room, BREJO_MSG.gathered, (result) => this.gathered(result))
      this.entering = player.position.y >= marshGate.y - 0.4 && riverOpen(this.tide)
      if (this.entering) player.face(player.position.x, player.position.y - 1)
      scene.time.addEvent({
        delay: 4200,
        loop: true,
        callback: () => {
          if (!this.sinking && this.frogsCalling) audio.play('canto_sapo')
        },
      })
    }
    this.advance()
  }
  private frogsCalling = false
  private birdsCalling = false
  get blocked() {
    return !!this.sinking || this.working || this.entering || this.leaping
  }
  /** The leap out of the water moves the farmer: nothing is told to the room until they stand on the bank. */
  get leaping() {
    return !!this.leap && !this.leap.done
  }
  get drowning() {
    return !!this.sinking
  }
  /** A friend about to leap out of the water: the others see them once they stand on the bank. */
  hides(friend: Readonly<Vec2>): boolean {
    return !this.parts.marsh && !riverOpen(this.tide) && isInTheWater(friend, this.bank)
  }
  arrive() {
    this.leap?.start()
    if (!this.entering || this.sinking) return
    const to = centre(15, 15)
    this.entering = false
    if (!riverOpen(this.tide)) return
    this.parts.walker.walkTo(to.x, to.y)
  }
  owns(object: Phaser.GameObjects.GameObject) {
    return this.pin.owns(object)
  }
  extras(target: Interactable) {
    if (target.actions.includes(ACTION.gather)) return { [ACTION.gather]: { caption: { text: ACTION_LABELS.gather } } }
    return {
      [ACTION.travel]: { iconId: this.parts.marsh ? bridgeIcon : target.target === frogDoor ? frogIcon : 'casa' },
    }
  }
  /** Gate and resource hits override standard water/ground interactions. */
  at(tile: Vec2, x: number, y: number): Interactable | undefined {
    if (!this.parts.marsh) return riverTap(tile, this.tide, this.parts.player.position, this.crossing)
    const point = worldToTile(x, y + deckRise, vec2())
    if (Math.abs(point.x - marshGate.x) < 0.65 && Math.floor(point.y) === pad + edge) {
      const target = marshExit()
      return this.gateOpen(this.tide) ? target : { ...target, actions: [] }
    }
    const id =
      this.habitat?.nodes.findIndex(
        ({ image }) => image.visible && (pieceCoversPoint(image, x, y) || Number.isFinite(nearbyPixel(image, x, y))),
      ) ?? -1
    const node = this.habitat?.nodes[id]
    if (node) return this.resource(id)
    if (!this.parts.map.collision.isBlockedAt(point.x, point.y)) return groundTarget(point, deckRise)
    return undefined
  }
  private resource(id: number): Interactable {
    const { image, at } = this.habitat!.nodes[id]!
    return {
      target: 'piece:' + image.frame.name,
      tile: at,
      pieceId: id,
      outline: { images: [image] },
      anchor: vec2(image.x + (image.x >= this.parts.player.sprite.x ? 34 : -34), image.y - image.height * 0.64),
      actions: [ACTION.walk, ACTION.gather],
    }
  }
  nearest() {
    const { position } = this.parts.player
    const id =
      this.habitat?.nodes.findIndex(
        (node) => node.image.visible && Math.hypot(position.x - node.at.x, position.y - node.at.y) < 1.3,
      ) ?? -1
    if (id >= 0) return this.resource(id)
    const gate = this.parts.marsh ? marshGate : riverGate
    if (Math.hypot(position.x - gate.x, position.y - gate.y) > 1.5) return
    if (!this.gateOpen(this.tide)) return
    return this.parts.marsh ? marshExit() : riverTap(gate, this.tide, position, this.crossing)
  }
  private gateOpen(tide: typeof this.tide) {
    return this.parts.marsh ? tide.canEnter : riverOpen(tide)
  }
  canTravel(target: string) {
    return (target !== frogDoor && !this.parts.marsh) || this.gateOpen(this.tide)
  }
  gather(id: number) {
    const node = this.habitat?.nodes[id]
    if (!node?.image.visible || node.taken || this.blocked) return
    const { scene, player, walker, room, reporter } = this.parts
    walker.walkTo(node.at.x, node.at.y, () => {
      if (
        this.blocked ||
        !node.image.visible ||
        Math.hypot(player.position.x - node.at.x, player.position.y - node.at.y) > 0.2
      )
        return
      const target = worldToTile(node.image.x, node.y + (node.land ? deckRise : 0), vec2())
      player.face(target.x, target.y)
      const swing = WILD_SWING[ACTION.gather]
      player.startWork(swing.cycle)
      this.working = true
      scene.time.delayedCall(swing.impactMs, () => {
        if (this.sinking || !node.image.visible || node.taken) return
        reporter.report(player.position, player.facing, false)
        reporter.flush()
        sendIfOpen(room, BREJO_MSG.gather, { id })
      })
      scene.time.delayedCall(swing.durationMs, () => {
        if (this.sinking) return
        player.endWork()
        this.working = false
      })
    })
  }
  private gathered(result: BrejoGathered) {
    if (this.sinking) return
    const { feedback, space, audio } = this.parts
    const node = this.habitat?.nodes[result.id]
    if (!node) return
    if (result.refusal) {
      if (result.refusal === FARM_REFUSAL.noEnergy) feedback.emit('noEnergy', {})
      else if (result.refusal === FARM_REFUSAL.bagFull) {
        const farmer = space.farmerOnScreen()
        feedback.emit('bagFull', { screenX: farmer.x, screenY: farmer.headTop })
      } else audio.play(SOUND.denied)
      return
    }
    audio.playInRow(SOUND.harvest)
    const at = space.toScreen(node.image)
    const origin = { screenX: at.x, screenY: at.y }
    const tally = new XpTally(feedback)
    tally.add(result.xpGain)
    tally.flush(at)
    feedback.emit('worked', { energy: BREJO_GATHER_ENERGY, ...origin })
    feedback.emit('harvested', { itemId: node.itemId, qty: node.itemId === 'larvas' ? BREJO_LARVAE_QTY : 1, ...origin })
  }
  advance() {
    const { store, marsh, map, walker, bubbles } = this.parts
    this.tideTime = store.now()
    const tide = brejoTideAt(this.tideTime)
    if (this.gateOpen(this.tide) !== this.gateOpen(tide)) bubbles.close()
    this.tide = tide
    const { x, y } = this.parts.player.position
    const retreat = onRiverCrossing(x, y) && (tide.canEnter || y >= BREJO_CROSSING.near)
    const crossing = riverOpen(tide) || retreat
    const key = marsh ? String(Math.ceil(tideFront(tide))) + tide.phase : String(crossing)
    if (this.grid === key) return
    this.grid = key
    map.collision = marsh ? deckGrid(tide) : crossing ? riverGrid({ ...map, collision: this.bank }, true) : this.bank
    walker.setCollision(map.collision)
  }
  update(night: boolean, rain: boolean, storm: boolean) {
    const { player, store, scene, marsh, bubbles } = this.parts
    const time = scene.time.now
    const foot = player.sprite
    this.pin.update(time, this.blocked || !this.gateOpen(this.tide))
    this.sinking?.update(time)
    this.crossing?.update(time, this.tide, foot)
    this.frogsCalling = !storm && (night || rain)
    this.birdsCalling = !storm && !night && !rain
    if (marsh)
      this.habitat?.nodes.forEach((n, i) => {
        n.taken = store.now() < (store.doc.brejoGathered?.[i] ?? 0)
      })
    this.habitat?.update(
      time,
      this.tideTime,
      this.tide,
      foot,
      night,
      rain,
      storm,
      this.sinking && time - this.sinking.start,
    )
    if (marsh && bubbles.selectedPiece !== undefined && !this.habitat?.nodes[bubbles.selectedPiece]?.image.visible)
      bubbles.close()
    return this.crossing?.rings
  }
  rescue() {
    if (this.sinking) return
    const { scene, player, walker, audio, close, rescue } = this.parts
    close()
    scene.input.enabled = false
    walker.halt()
    walker.recentre()
    player.endWork()
    player.turnTo('down')
    const washMs = this.parts.marsh ? plankClearedMs : 150
    this.sinking = new Submersion(scene, player, washMs)
    audio.play(SOUND.bobberSplash)
    scene.time.delayedCall(washMs + 3200, () => {
      prepareFocus(scene, false)?.(1700)
      scene.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, rescue)
      scene.cameras.main.fadeOut(1750, 0, 0, 0)
    })
  }
}
