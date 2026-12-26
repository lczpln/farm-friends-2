import type { Room } from '@colyseus/sdk'
import { atDensity, FARM_MSG, werewolfNight, type GameMap, type PlayerDoc, type Vec2 } from '@ff2/shared'
import Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import type { FarmWilds } from './FarmWilds'
import { MoonlitBushes } from './MoonlitBushes'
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
  private readonly scenery: MoonlitBushes
  private readonly reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  private run?: ReturnType<typeof startRun>
  private nextCheck = 0
  private nextLane = 0
  private retry = 0
  private granted = false
  private spent = false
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
    now: number,
  ) {
    this.scenery = new MoonlitBushes(scene, map, pieces, wilds)
    this.scenery.refresh(werewolfNight(now) !== undefined, true)
    const stop = onRoomMessage<number>(room, FARM_MSG.werewolf, (night) => {
      if (this.timing?.night === night) this.granted = true
    })
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      stop()
      this.closed = true
      this.release?.()
    })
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

  private findLane(feet: readonly Vec2[]) {
    const standing = [...this.pieces, ...this.wilds.grownImages()]
    const plants = this.pieces
      .filter((image) => image.name === BUSH && image.visible)
      .map<Plant>((image) => ({ x: image.x, y: image.y, image }))
    plants.push(...this.scenery.plants.filter((p) => !p.occupied))
    return chooseLane(
      plants.filter((p) => p.image.alpha > 0.95),
      this.map.collision,
      this.scene.cameras.main.worldView,
      feet,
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

  update(now: number, doc: PlayerDoc, feet: readonly Vec2[], deltaMs: number, watching: boolean, editing: boolean) {
    this.scenery.update(feet, deltaMs, editing)
    if (this.run) {
      if (this.reduced.matches || werewolfNight(now) !== this.timing?.night || (watching && this.run.update(deltaMs))) {
        this.run.destroy()
        this.run = undefined
        this.release?.()
        this.release = undefined
      }
      return
    }
    if (now >= this.nextCheck || now < this.nextCheck - CHECK_MS) {
      this.nextCheck = now + CHECK_MS
      const night = werewolfNight(now)
      this.scenery.refresh(night !== undefined)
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
    const lane = this.findLane(feet)
    if (!lane) {
      this.nextLane = now + CHECK_MS
      return
    }
    if (!this.granted) {
      if (sendIfOpen(this.room, FARM_MSG.werewolf, timing.night)) this.retry = now + RETRY_MS
      return
    }
    this.spent = true
    this.run = startRun(this.scene, lane, timing.right)
  }
}
