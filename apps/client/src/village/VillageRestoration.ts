import {
  CHAPEL_LAMP,
  VILLAGE_MSG,
  vec2,
  type GameMap,
  type MapPiece,
  type VillageGoalId,
  type VillageRestorations,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { DEPTH } from '../constants/depth'
import { CHAPEL_LAMP_PIECE, LANDMARKS, RESTORATION } from '../constants/donation'
import { ICONS_KEY } from '../constants/entry'
import { PIECE_LIGHTS } from '../constants/lighting'
import { FEEL } from '../constants/ui'
import { BIOME_SIGN } from '../constants/trail'
import { onRoomMessage } from '../net/onRoomMessage'
import { sendIfOpen } from '../net/sendIfOpen'
import { iconFrame } from '../ui/icons'
import type { Toast } from '../ui/kit/Toast'
import type { GroundShadows } from '../world/GroundShadows'
import { addPieceImage, shadowStampOf } from '../world/PieceLayer'
import type { WorldLighting } from '../world/WorldLighting'
import type { WorldWalker } from '../world/WorldWalker'
import type { DonationBox } from './DonationBox'

interface Parts {
  scene: Phaser.Scene
  room: Room
  map: GameMap
  images: Phaser.GameObjects.Image[]
  shadows: GroundShadows
  lighting: WorldLighting
  walker: WorldWalker
  audio: GameAudio
  toast: Toast
  donation: DonationBox
}

/** Only the first witness sees the glide. Returning farmers get the new frames without replaying it. */
export class VillageRestoration {
  private readonly queue: { goal: VillageGoalId; unveil: boolean }[] = []
  private running = false
  private nameCardUntil = 0
  private readonly pending = new Set<VillageGoalId>()

  constructor(private readonly parts: Parts) {
    onRoomMessage(parts.room, VILLAGE_MSG.bell, () => parts.audio.play(RESTORATION.bell, 0))
    onRoomMessage<VillageRestorations>(parts.room, VILLAGE_MSG.restorations, (changes) => this.receive(changes))
  }

  ready(): void {
    this.nameCardUntil = this.parts.scene.time.now + BIOME_SIGN.totalMs
    sendIfOpen(this.parts.room, VILLAGE_MSG.landmarksReady)
  }

  get showing(): boolean {
    return this.pending.size > 0
  }

  private receive({ restored, announce, unveil }: VillageRestorations): void {
    for (const goal of unveil) this.pending.add(goal)
    for (const goal of restored) if (!this.pending.has(goal)) this.restore(goal, false)
    for (const goal of announce) this.queue.push({ goal, unveil: unveil.includes(goal) })
    if (this.running || !this.queue.length) return
    this.running = true
    // Let arrival's name card leave, or the last coins land before folding away the paper.
    const time = this.parts.scene.time
    const wait = this.parts.donation.isOpen && this.showing ? RESTORATION.coinWaitMs : this.nameCardUntil - time.now
    if (wait > 0) time.delayedCall(wait, () => this.next())
    else this.next()
  }

  private next(): void {
    const event = this.queue.shift()
    const { scene, walker, donation, audio, toast } = this.parts
    if (!event) {
      this.running = false
      return
    }
    const { goal, unveil } = event
    const tell = () => {
      toast.show(LANDMARKS[goal].toast)
      scene.time.delayedCall(FEEL.toastMs, () => {
        if (unveil) {
          this.pending.delete(goal)
          walker.recentre()
        }
        this.next()
      })
    }
    const image = this.parts.images.find((i) => i.name === goal + '_ruina')
    if (!unveil || !image) {
      this.pending.delete(goal)
      tell()
      return
    }
    donation.close()
    walker.lookAt(image.x + RESTORATION.viewShiftPx[goal], image.y - image.displayHeight * 0.45, RESTORATION.glideMs)
    scene.time.delayedCall(RESTORATION.glideMs, () => {
      this.restore(goal, true)
      audio.play(RESTORATION.jingle, 0)
      tell()
    })
  }

  private restore(goal: VillageGoalId, celebrate: boolean): void {
    const { scene, map, images, shadows } = this.parts
    const index = map.pieces.findIndex((p) => p.piece === goal + '_ruina')
    const image = images[index]
    const piece = map.pieces[index]
    const frame = LANDMARKS[goal].frame
    if (!piece || !image || image.name === frame) return
    image.setFrame(frame).setName(frame)
    shadows.replace(piece.id, shadowStampOf(scene.textures.get(PIECES_ATLAS_KEY), frame, piece, image.x, image.y))
    if (goal === 'capela') this.lightChapel(piece, image, celebrate)
    if (!celebrate) return
    // Atelier's aparecer: grow from the foot with a small overshoot.
    this.appear(image)
    for (let i = 0; i < RESTORATION.sparkles; i++) {
      const angle = (2 * Math.PI * i) / RESTORATION.sparkles
      const spark = scene.add
        .image(image.x, image.y - image.height * 0.42, ICONS_KEY, iconFrame(scene, RESTORATION.sparkleIcon))
        .setDepth(DEPTH.bubbles)
        .setScale(0)
      scene.tweens.add({
        targets: spark,
        x: spark.x + Math.cos(angle) * image.width * 0.55,
        y: spark.y + Math.sin(angle) * image.height * 0.45,
        scale: 1.3,
        alpha: { from: 1, to: 0, ease: 'Quad.In' },
        delay: i * 24,
        duration: RESTORATION.sparkleMs,
        ease: 'Quad.Out',
        onComplete: () => spark.destroy(),
      })
    }
  }

  private appear(image: Phaser.GameObjects.Image): void {
    image.setScale(0.6)
    this.parts.scene.tweens.add({ targets: image, scale: 1, duration: RESTORATION.appearMs, ease: 'Back.Out' })
  }

  /** The lamp and the lit windows come with the restored chapel, never before (Lucas 2026-12-10); in turns if watched. */
  private lightChapel(chapel: MapPiece, image: Phaser.GameObjects.Image, celebrate: boolean): void {
    const { scene, lighting } = this.parts
    if (!celebrate) {
      this.addChapelLamp(chapel)
      lighting.addPieceLights([image])
      return
    }
    scene.time.delayedCall(RESTORATION.lampAfterMs, () => this.appear(this.addChapelLamp(chapel)))
    let window = -1
    for (const { kind, x, y } of PIECE_LIGHTS[image.name] ?? []) {
      // A window's light on the grass comes with it.
      if (kind !== 'windowGround') window++
      const wait = RESTORATION.windowsAfterMs + window * RESTORATION.windowStepMs
      scene.time.delayedCall(wait, () => lighting.addLight(image.x + x, image.y + y, kind))
    }
  }

  private addChapelLamp(chapel: MapPiece): Phaser.GameObjects.Image {
    const { scene, shadows, lighting } = this.parts
    const { id, frame } = CHAPEL_LAMP_PIECE
    const position = vec2(chapel.position.x + CHAPEL_LAMP.u, chapel.position.y + CHAPEL_LAMP.v)
    const lamp = addPieceImage(scene, { id, piece: frame, position, footprint: [] })
    const atlas = scene.textures.get(PIECES_ATLAS_KEY)
    shadows.replace(id, shadowStampOf(atlas, frame, { footprint: [] }, lamp.x, lamp.y))
    lighting.addPieceLights([lamp])
    return lamp
  }
}
