import { DANCE, atDensity, tileToWorld, vec2, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { DEPTH } from '../constants/depth'
import { addIcon } from '../ui/icons'

const BEAT = 340
const TURN = 12
const TRANSFORM = 16
const FALL = TRANSFORM + 3
const END = FALL + 9

/** Two partners face inward, placing alternate feet slightly ahead. */
export function dancePrint(beat: number, partner: number, foot: number) {
  const paws = partner === 1 && beat >= TRANSFORM
  const step = Math.min(beat, TRANSFORM)
  const angle = Math.PI * ((2 * step) / TURN + partner)
  const side = (foot % 2 === 0 ? -1 : 1) * (paws ? 5 : 5.5)
  const radius = 16 + (paws ? (foot < 2 ? -6 : 6) : foot === beat % 2 ? -1.5 : 1.5)
  return {
    x: Math.round(atDensity(radius * Math.cos(angle) - side * Math.sin(angle))),
    y: Math.round(atDensity(0.64 * (radius * Math.sin(angle) + side * Math.cos(angle)))),
    angle: (360 * step) / TURN + partner * 180 - 90,
    paws,
  }
}

/** The middle of the dance (world px): up the screen from the tracks one steps on, so the farmer never covers it. */
export function danceCentre(spot: Vec2): Vec2 {
  const { x, y } = tileToWorld(spot.x, spot.y, vec2())
  return vec2(x + atDensity(5), y - atDensity(40))
}

/** A private rehearsal on the open paving. Neither the collision nor the restoration of the stage changes. */
export class BandstandDance {
  private readonly reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  private readonly mark: Phaser.GameObjects.Image
  private readonly centre: Vec2
  private readonly prints: Phaser.GameObjects.Image[] = []
  private bow?: Phaser.GameObjects.Image
  private beat = -1
  private elapsed = 0
  private finished = false
  private loaded = false

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly spot: Vec2,
    private readonly audio: GameAudio,
    private readonly onBow: () => void,
  ) {
    const { x, y } = tileToWorld(spot.x, spot.y, vec2())
    this.centre = danceCentre(spot)
    this.mark = addIcon(scene, x, y, 'andar').setDisplaySize(atDensity(13), atDensity(13)).setDepth(DEPTH.flatPieces)
  }

  update(player: Vec2, ready: boolean, delta: number) {
    if (this.finished) return
    const distance = (player.x - this.spot.x) ** 2 + (player.y - this.spot.y) ** 2
    if (distance > DANCE.radius ** 2) {
      if (this.bow) this.reset()
      return
    }
    if (!this.loaded) {
      this.loaded = true
      this.audio.load([SOUND.stepEarth, SOUND.windChime, SOUND.howl])
    }
    if (!ready) return
    if (!this.bow && distance <= DANCE.reach ** 2) {
      this.elapsed = 0
      this.mark.setVisible(false)
      this.bow = addIcon(this.scene, 0, 0, 'laco-xadrez')
        .setDepth(DEPTH.worldSprites + this.centre.y)
        .setVisible(false)
    }
    if (!this.bow) return
    this.elapsed += Math.min(delta, BEAT / 2)
    const t = this.elapsed / BEAT
    const beat = Math.floor(t)
    if (beat >= END) {
      this.destroy()
      this.onBow()
      return
    }
    const { x, y } = this.centre
    const still = this.reduced.matches
    const phase = still && beat < TRANSFORM ? 0 : Math.min(beat, TRANSFORM)
    if (beat !== this.beat) {
      this.beat = beat
      if (beat <= TRANSFORM) {
        this.audio.play(SOUND.stepEarth, beat % 3 === 0 ? -5 : 3, beat % 3 === 0 ? 1 : 0.75)
        if (beat === TRANSFORM) this.audio.play(SOUND.howl, 2, 0.45)
        if (beat === 0 || beat === TRANSFORM) {
          for (const print of this.prints) print.destroy()
          this.prints.length = 0
          for (let i = 0; i < (beat === 0 ? 4 : 6); i++) {
            const paw = beat === TRANSFORM && i >= 2
            const size = atDensity(paw ? 9 : 10)
            this.prints.push(
              addIcon(this.scene, 0, 0, paw ? 'pegada-lobo' : 'pegada-botina')
                .setDepth(DEPTH.flatPieces)
                .setDisplaySize(size, size),
            )
          }
        }
        this.prints.forEach((print, i) => {
          const pose = dancePrint(phase, i < 2 ? 0 : 1, i < 2 ? i : i - 2)
          print.setPosition(x + pose.x, y + pose.y).setAngle(pose.angle)
        })
      }
      if (beat === 2 || beat === FALL) this.audio.play(SOUND.windChime, beat === 2 ? 0 : -4, 0.75)
    }
    const alpha = Math.min(1, (END - t) / 2)
    for (const print of this.prints) print.setAlpha(alpha * 0.9)
    const angle = Math.PI * (1 + (2 * (still ? 0 : Math.min(t, TRANSFORM))) / TURN)
    const drop = still ? 1 : Math.max(0, Math.min(1, (t - FALL) / 3))
    const bob = still ? 0 : Math.sin(t * Math.PI) * 2
    this.bow
      .setVisible(beat >= 2)
      .setPosition(
        x + Math.round(atDensity(16 * Math.cos(angle) * (1 - drop))),
        y + Math.round(atDensity((10 * Math.sin(angle) - 18 + bob) * (1 - drop) + drop * 17)),
      )
      .setAngle(still ? 0 : bob * 5 + drop * 18)
      .setAlpha(alpha)
      .setDisplaySize(atDensity(12), atDensity(12))
  }

  /** Retire locally before the room answers. Only an interrupted dance can be tried again. */
  destroy(): void {
    if (this.finished) return
    this.finished = true
    this.clear()
    this.mark.destroy()
  }

  private clear() {
    this.bow?.destroy()
    this.bow = undefined
    for (const print of this.prints) print.destroy()
    this.prints.length = 0
  }

  private reset() {
    this.clear()
    this.beat = -1
    this.mark.setVisible(true)
  }
}
