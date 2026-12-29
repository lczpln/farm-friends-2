import type { Room } from '@colyseus/sdk'
import {
  FARM_MSG,
  VANE_FRAME,
  USE_DECORATION,
  STOP_DECORATION,
  isDecorationId,
  PLACED_PIECE_FIRST_ID,
  type PlayerDoc,
  type DecorationNotice,
  type GameMap,
  type MapPiece,
  type FarmRoomView,
  type UsePlace,
  type Vec2,
} from '@ff2/shared'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { CHARACTER_CYCLE } from '../constants/character'
import { DECOR_TIMING as T, RIDE, lookoutZoom } from '../constants/decorationMotion'
import { CONFETTI, CONFETTI_PIECE } from '../constants/gateDecorations'
import type { Player } from '../entities/Player'
import { onRoomMessage } from '../net/onRoomMessage'
import type { RemoteFarmers } from '../net/RemoteFarmers'
import { sendIfOpen } from '../net/sendIfOpen'
import type { SkyWatch } from '../world/SkyWatch'
import { windKmh } from '../world/weatherLook'
import type { WorldLighting } from '../world/WorldLighting'
import { DecorationMotion } from './DecorationMotion'
import { GateConfetti } from './GateConfetti'

type WalkBeside = (place: UsePlace, use: () => void) => boolean
interface Ride {
  motion: DecorationMotion
  ms: number
  creak: number
}

/** The room echoes accepted taps to all farmers. Only the drawing leaves the walkable ground. */
export class FarmDecorations {
  private readonly pieces = new Map<number, DecorationMotion>()
  private readonly rides = new Map<string, Ride>()
  private zoom = 1
  private activeVane?: DecorationMotion
  private readonly confetti: GateConfetti

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly room: Room,
    private readonly map: GameMap,
    private readonly images: Phaser.GameObjects.Image[],
    private readonly audio: GameAudio,
    private readonly lighting: WorldLighting,
    private readonly player: Player,
    private readonly others: RemoteFarmers | undefined,
    private readonly sky: SkyWatch,
    private readonly observer: PlayerDoc,
    /** What stands in the room on screen; empty in the yard. */
    private readonly roomPieces: () => Iterable<{ piece: MapPiece; image: Phaser.GameObjects.Image }> = () => [],
  ) {
    this.confetti = new GateConfetti(scene, CONFETTI.reach.farm)
    this.refresh()
    const off = onRoomMessage<DecorationNotice>(room, USE_DECORATION, ({ pieceId, sessionId }) => {
      const motion = this.pieces.get(pieceId)
      this.release(sessionId)
      if (!motion) return
      motion.sound()
      if (RIDE[motion.id]) {
        this.rides.set(sessionId, { motion, ms: 0, creak: T.creak })
      }
    })
    scene.events.once('shutdown', () => {
      off()
      for (const item of this.pieces.values()) item.dispose()
    })
  }
  refresh() {
    for (const [id, item] of this.pieces)
      if (!item.image.active) {
        if (this.activeVane === item) this.activeVane = undefined
        item.dispose()
        this.pieces.delete(id)
      }
    this.map.pieces.forEach((piece, i) => {
      if (piece.id >= PLACED_PIECE_FIRST_ID && isDecorationId(piece.piece) && !this.pieces.has(piece.id)) {
        this.pieces.set(piece.id, new DecorationMotion(piece, this.images[i]!, this.lighting, this.audio))
      }
    })
    for (const { piece, image } of this.roomPieces())
      if (isDecorationId(piece.piece) && !this.pieces.has(piece.id))
        this.pieces.set(piece.id, new DecorationMotion(piece, image, this.lighting, this.audio, true))
  }
  use(id: number, walkBeside: WalkBeside) {
    const item = this.pieces.get(id)
    if (!item) return
    if (this.rides.get(this.room.sessionId)?.motion === item) {
      this.stand()
      return
    }
    walkBeside(item.piece, () => {
      if (!item.image.active) return
      this.player.facing = item.id === 'rede' ? 'right' : 'down'
      // Only the observer sees this prank. It never changes the actual weather reading.
      if (item.id === VANE_FRAME && !item.indoors) {
        if (this.activeVane !== item) this.activeVane?.endTale()
        this.activeVane = item
        return item.inspectVane(this.observer, () => sendIfOpen(this.room, FARM_MSG.sawCap, id))
      }
      sendIfOpen(this.room, USE_DECORATION, id)
    })
  }
  private release(id: string) {
    const ride = this.rides.get(id)
    if (!this.rides.delete(id)) return
    if (id === this.room.sessionId) {
      this.player.endWork()
      if (ride?.motion.id === 'mirante' && ride.ms > 0) {
        this.scene.cameras.main.setZoom(this.zoom)
        this.lighting.coverView(1)
      }
    } else this.others?.figureOf(id)?.decorate(undefined)
  }
  stand() {
    const id = this.room.sessionId
    if (!this.rides.has(id)) return
    this.release(id)
    sendIfOpen(this.room, USE_DECORATION, STOP_DECORATION)
  }
  get watching() {
    return this.rides.get(this.room.sessionId)?.motion.id === 'mirante'
  }
  hurry() {
    const ride = this.rides.get(this.room.sessionId)
    if (ride?.motion.id !== 'mirante') return false
    this.stand()
    return true
  }
  update(delta: number, now: number, inside: boolean, editing: boolean) {
    const cam = this.scene.cameras.main
    if (editing || this.player.isMoving) this.stand()
    const sky = this.sky.reading
    const wind = sky ? windKmh(sky) : 0
    const radios = (this.room.state as FarmRoomView).radios
    for (const item of this.pieces.values()) {
      if (item.id === 'radio-de-pilha') item.tuneRadio(radios.has(String(item.piece.id)))
      let riding = false
      for (const ride of this.rides.values()) if (ride.motion === item) riding = true
      const [breeze, reading] = item.indoors ? [0, undefined] : [wind, sky]
      // A room's pieces only exist while the room is on screen.
      const hidden = !item.indoors && inside
      item.update(delta, now, cam.worldView, this.player.position, breeze, riding, hidden, reading)
    }
    for (const [id, ride] of this.rides) this.draw(id, ride, delta)
  }
  /** Once a frame, with every farmer's feet (world px): the gate in carnival colours greets who comes by. */
  greet(delta: number, feet: readonly Vec2[]) {
    const masks = [...this.pieces.values()].filter(({ id }) => id === CONFETTI_PIECE)
    this.confetti.update(
      delta,
      masks.map(({ image }) => image),
      feet,
    )
  }
  private draw(id: string, ride: Ride, delta: number) {
    const local = id === this.room.sessionId
    const remote = local ? undefined : this.others?.figureOf(id)
    const { motion } = ride
    if (!motion.image.active || (!local && (!remote || (ride.ms > T.settle && this.others?.moving(id))))) {
      this.release(id)
      return
    }
    const pose = RIDE[motion.id]!
    const { image } = motion
    const climb = pose.cycle === CHARACTER_CYCLE.climb
    const tower = motion.id === 'mirante'
    if (local && ride.ms === 0) this.zoom = this.scene.cameras.main.zoom
    ride.ms += delta
    const t = ride.ms
    const hold = T.watch + (tower ? 2 * T.zoom : 0)
    const end = T.climb * 2 + hold
    if (climb && t >= end) {
      this.release(id)
      return
    }
    if (climb && tower && local) {
      this.lighting.coverView(T.wide * this.zoom)
      this.scene.cameras.main.setZoom(this.zoom * lookoutZoom(t - T.climb))
    }
    if (!climb && (ride.creak -= delta) <= 0) {
      motion.sound()
      ride.creak = T.creak
    }
    const raised = climb ? Math.min(1, t / T.climb, (end - t) / T.climb) : 1
    const cycle = climb && raised === 1 ? (tower ? CHARACTER_CYCLE.idle : CHARACTER_CYCLE.talk) : pose.cycle
    const sway = pose.travel ? motion.sway * pose.travel : 0
    const x = Math.round(image.x + pose.x + sway + (climb ? (raised - 1) * 12 : 0))
    const y = Math.round(image.y + pose.y * raised + (climb ? (1 - raised) * 12 : sway * (pose.slope ?? 0)))
    const depth = image.depth + 1
    if (local) {
      this.player.loopWork(cycle)
      this.player.stepOnto(x, y, Math.min(1, t / T.settle, climb ? (end - t) / T.settle : 1))
      this.player.sprite.setDepth(depth)
    } else remote?.decorate(cycle, { x, y, depth })
  }
}
