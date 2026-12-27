import type { Room } from '@colyseus/sdk'
import {
  atDensity,
  DANCE,
  FARM_MSG,
  firstWolfNight,
  PLACED_PIECE_FIRST_ID,
  werewolfNight,
  type GameMap,
  type PlayerDoc,
  type Vec2,
} from '@ff2/shared'
import Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import type { FarmWilds } from './FarmWilds'
import { SOUND } from '../constants/audio'
import { reportClientError } from '../debug/errorReporter'
import { CharacterSheets } from '../entities/characterSheets'
import { onRoomMessage } from '../net/onRoomMessage'
import { sendIfOpen } from '../net/sendIfOpen'
import { depthOfFoot } from '../world/depth'
import { pieceCoversPoint } from '../world/pieceOpacity'
import { chooseLane } from './werewolfLane'
import { WerewolfTiming } from './werewolfTiming'
import { startRun, WOLF_KEY, type Plant } from './WerewolfRun'

const BUSH = 'arbusto'
const CHECK_MS = 500
const RETRY_MS = 5_000

/** An owner-only visitor. Nothing here is added to the farm's pieces or the input layer. */
export class Werewolf {
  private timing?: WerewolfTiming
  private readonly reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  private run?: ReturnType<typeof startRun>
  private nextCheck = 0
  private nextLane = 0
  private retry = 0
  private granted = false
  private spent = false
  private awaitingSight = false
  private release?: () => void
  private loading = false
  private closed = false

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly room: Room,
    private readonly map: GameMap,
    private readonly pieces: readonly Phaser.GameObjects.Image[],
    private readonly wilds: FarmWilds,
    private readonly audio: GameAudio,
  ) {
    const stop = onRoomMessage<number>(room, FARM_MSG.werewolf, (night) => {
      if (this.timing?.night === night) this.granted = true
    })
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      stop()
      this.closed = true
      scene.events.off(Phaser.Scenes.Events.RENDER, this.confirmSight)
      this.release?.()
    })
  }

  private readonly confirmSight = () => {
    if (!document.hidden && this.run?.visibleInFrame() && this.timing) {
      if (sendIfOpen(this.room, FARM_MSG.sawWerewolf, this.timing.night)) this.awaitingSight = false
    }
  }

  private async preload() {
    this.loading = true
    try {
      const release = await CharacterSheets.of(this.scene).acquire(this.scene, [WOLF_KEY])
      if (this.closed || !this.timing?.appears) release()
      else this.release = release
    } catch (error) {
      if (!this.closed) reportClientError(error)
    } finally {
      this.loading = false
    }
  }

  private findLane(feet: readonly Vec2[], preferEast: boolean) {
    const standing = [...this.pieces, ...this.wilds.grownImages()]
    const plants = this.pieces
      .filter((image, index) => {
        const piece = this.map.pieces[index]
        return (
          piece &&
          piece.id < PLACED_PIECE_FIRST_ID &&
          piece.piece === BUSH &&
          image.name === BUSH &&
          image.visible &&
          image.alpha > 0.95
        )
      })
      .map<Plant>((image) => ({ x: image.x, y: image.y, image }))
    return chooseLane(
      plants,
      this.map.collision,
      this.scene.cameras.main.worldView,
      feet,
      preferEast,
      (left, right) => {
        // A canopy can hide a walkable lane. Probe only after all cheaper geometry checks pass.
        for (const image of standing) {
          if (
            !image.visible ||
            image === left.image ||
            image === right.image ||
            image.depth < depthOfFoot(Math.min(left.y, right.y)) ||
            image.x + image.width < left.x ||
            image.x - image.width > right.x
          )
            continue
          for (let i = 0; i <= 10; i++) {
            const x = left.x + ((right.x - left.x) * i) / 10
            const y = left.y + ((right.y - left.y) * i) / 10
            if (image.depth >= depthOfFoot(y) && pieceCoversPoint(image, x, y - atDensity(9))) return false
          }
        }
        return true
      },
    )
  }

  update(now: number, doc: PlayerDoc, feet: readonly Vec2[], deltaMs: number, watching: boolean) {
    if (this.run) {
      if (this.reduced.matches || werewolfNight(now) !== this.timing?.night || (watching && this.run.update(deltaMs))) {
        this.awaitingSight = false
        this.run.destroy()
        this.run = undefined
        this.release?.()
        this.release = undefined
      } else if (this.awaitingSight && watching) {
        this.scene.events.once(Phaser.Scenes.Events.RENDER, this.confirmSight)
      }
      return
    }
    if (now >= this.nextCheck || now < this.nextCheck - CHECK_MS) {
      this.nextCheck = now + CHECK_MS
      const night = werewolfNight(now)
      if (night !== this.timing?.night) {
        this.release?.()
        this.release = undefined
        this.granted = this.spent = false
        this.retry = this.nextLane = 0
        this.timing = night === undefined ? undefined : new WerewolfTiming(doc.id, night, doc.werewolfSeen)
        if (this.timing) this.audio.load([SOUND.howl])
      }
    }
    const timing = this.timing
    if (!timing) return
    if (timing.step(deltaMs, watching) && werewolfNight(now) === timing.night) this.audio.play(SOUND.howl, 0)
    if (!watching || !timing.appears || this.spent || this.reduced.matches) return
    if (!this.release) {
      if (!this.loading && now >= this.retry) {
        this.retry = now + RETRY_MS
        void this.preload()
      }
      return
    }
    if (!timing.ready || now < this.nextLane || (!this.granted && now < this.retry)) return
    if (werewolfNight(now) !== timing.night) return
    const lane = this.findLane(feet, timing.right)
    if (!lane) {
      this.nextLane = now + CHECK_MS
      return
    }
    if (!this.granted) {
      if (sendIfOpen(this.room, FARM_MSG.werewolf, timing.night)) this.retry = now + RETRY_MS
      return
    }
    this.spent = true
    this.run = startRun(this.scene, lane)
    this.awaitingSight = !doc.story.seen.includes(DANCE.note) && firstWolfNight(doc) === undefined
  }
}
