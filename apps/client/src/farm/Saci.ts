import { CAUSO_MEMORY, VANE_FRAME, type PlayerDoc } from '@ff2/shared'
import { DECOR_SOUND } from '../constants/decorationMotion'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { DEPTH } from '../constants/depth'
import { EFFECT } from '../constants/effects'
import { addIcon } from '../ui/icons'

// A low, left-panned field whistle. The gust and the first print arrive from the right.
export const WHISTLE = 'canto_passaro_6'
const LEAF = EFFECT.leafGreen
const LEAVES = 22
// Offset each of the three spirals so the delayed leaves do not bunch up on one side.
const SPIRALS = 3
const TURN = 2 * Math.PI
const TURN_MS = 960
const HOP_MS = 360
const HOPS = 8
const RISE_MS = 1300
const LAND_MS = HOPS * HOP_MS + RISE_MS
const END_MS = LAND_MS + 1500
// Comb positions relative to the vane's foot on each of its twelve authored frames.
const COMB = [
  [10, -74],
  [12, -76],
  [9, -80],
  [3, -82],
  [-4, -82],
  [-9, -80],
  [-11, -76],
  [-10, -74],
  [-6, -73],
  [-3, -74],
  [3, -74],
  [6, -73],
] as const
const STEPS = COMB.length
const clamp = (t: number) => Math.min(1, Math.max(0, t))

const JAM_MS = 180
const REVERSE_FRAMES = 3

/** The vane always responds to a tap. Only an observer without the keepsake can disturb the wind. */
export class VaneTurn {
  private stage: 'idle' | 'turn' | 'jam' = 'idle'
  private age = 0
  private reveal?: Saci
  private readonly still = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  constructor(
    private readonly vane: Phaser.GameObjects.Image,
    private readonly audio: GameAudio,
    private readonly observer: PlayerDoc,
    private readonly onCap: () => void,
  ) {}

  inspect() {
    if (this.observer.story.seen.includes(CAUSO_MEMORY.saci)) this.destroy()
    if (this.reveal) return this.reveal.spin()
    if (this.stage === 'jam') {
      this.reveal = new Saci(this.vane, this.audio)
      return
    }
    this.age = 0
    this.stage = this.stage === 'turn' ? 'jam' : 'turn'
    this.audio.play(DECOR_SOUND[VANE_FRAME], this.stage === 'turn' ? 0 : -4)
  }

  update(delta: number, wind: number, gain: number) {
    if (this.reveal) {
      const index = this.reveal.update(delta, wind, gain)
      if (this.reveal.finished) {
        this.destroy()
        this.onCap()
      }
      return index
    }
    if (this.stage === 'idle') return wind
    this.age = Math.min(TURN_MS, this.age + delta)
    const turn = this.stage === 'turn'
    const progress = turn ? this.age / TURN_MS : clamp((this.age - JAM_MS) / (TURN_MS - JAM_MS))
    const arc = turn ? STEPS : -REVERSE_FRAMES
    const shift = this.still ? (turn ? 0 : arc) : Math.round(arc * progress * (2 - progress))
    return (wind + STEPS + shift) % STEPS
  }

  destroy() {
    this.reveal?.destroy()
    this.reveal = undefined
    this.stage = 'idle'
  }
}

/** Allocate the footprint and leaves only once the third tap reveals the whistle. */
class Saci {
  private readonly prints: Phaser.GameObjects.Image[]
  private readonly leaves: Phaser.GameObjects.Image[]
  private readonly frames: string[]
  private readonly cap: Phaser.GameObjects.Image
  private readonly thread: Phaser.GameObjects.Image
  private readonly still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  private spinning = false
  private age = 0
  private hops = 0

  constructor(
    private readonly vane: Phaser.GameObjects.Image,
    private readonly audio: GameAudio,
  ) {
    const { scene, x, y, depth } = vane
    this.cap = addIcon(scene, x, y, 'gorro-saci')
      .setDepth(depth + 1)
      .setVisible(false)
    // The loose yarn on the spindle is a narrow strip of the same red wool.
    this.thread = addIcon(scene, x, y - 44, 'gorro-saci')
      .setCrop(6, 20, 18, 4)
      .setOrigin(0.18, 0.68)
      .setDepth(depth + 1)
    this.prints = Array.from({ length: HOPS }, (_, i) => {
      const angle = (TURN * i) / HOPS
      return addIcon(scene, x + Math.round(Math.cos(angle) * 64), y + Math.round(Math.sin(angle) * 32), 'pegada-saci')
        .setDepth(DEPTH.flatPieces)
        .setRotation(Math.atan2(-2 * Math.sin(angle), -Math.cos(angle)) + 0.28)
        .setScale(0.98, 0.79)
        .setVisible(false)
    })
    this.frames = scene.textures.get(LEAF.key).getFrameNames()
    this.leaves = Array.from({ length: LEAVES }, () =>
      scene.add
        .image(x, y, LEAF.key, this.frames[0])
        .setOrigin(...LEAF.origin)
        .setScale(1.08)
        .setVisible(false),
    )
    this.audio.play(WHISTLE, -8)
  }

  /** Ignore repeated taps during the reveal. No timeout on following the clue. */
  spin() {
    if (this.spinning) return
    this.spinning = true
    this.age = 0
    this.thread.setVisible(false)
  }

  get finished() {
    return this.spinning && this.age >= END_MS
  }
  destroy() {
    this.cap.destroy()
    this.thread.destroy()
    for (const mark of this.prints) mark.destroy()
    for (const leaf of this.leaves) leaf.destroy()
  }

  update(delta: number, wind: number, gain: number) {
    const end = this.spinning ? END_MS : TURN_MS
    const before = this.age
    this.age = Math.min(end, before + delta)
    const t = this.age
    // The clue points upwind. A final lazy turn releases the vane to the weather.
    const reverse = this.spinning ? 1 - clamp((t - HOP_MS * HOPS) / RISE_MS) : clamp(t / TURN_MS)
    const shift = this.spinning
      ? -Math.round(STEPS * (this.still ? 0.5 * reverse : 1.5 * reverse * (2 - reverse)))
      : -REVERSE_FRAMES - Math.round(REVERSE_FRAMES * reverse)
    const index = (wind + 2 * STEPS + shift) % STEPS
    if (before < end) {
      this.steps(gain)
      if (this.spinning && !this.still) this.gust()
    }
    const [comb, cy] = COMB[index]!
    const cx = this.vane.flipX ? -comb : comb
    if (!this.spinning && !this.still) this.thread.setRotation(0.52 + 0.32 * Math.sin(this.vane.scene.time.now / 132))
    const { x, y, depth } = this.vane
    if (before < LAND_MS && this.spinning && t >= LAND_MS) this.audio.play(SOUND.windChime, 2, 0.7 * gain)
    const rise = this.spinning ? clamp(1 - (LAND_MS - t) / RISE_MS) : 0
    if (rise > 0) {
      const flight = this.still ? 0 : 1 - rise
      const bounce = this.still ? 0 : Math.sin(clamp((t - LAND_MS) / 250) * Math.PI)
      this.cap
        .setVisible(true)
        .setDepth(depth + 1)
        .setPosition(
          x + cx + Math.round(48 * flight * Math.cos(TURN * rise)),
          y + cy + Math.round(flight * 66 - 60 * Math.sin(Math.PI * flight) - 6 * bounce),
        )
        .setOrigin(0.5, 0.78)
        .setFlipX(cx < 0)
        .setScale(0.86 + 0.2 * flight)
    }
    return index
  }

  private steps(gain: number) {
    const count = this.spinning ? Math.min(HOPS, 1 + Math.floor(this.age / HOP_MS)) : Number(this.age >= TURN_MS * 0.65)
    if (count > this.hops) this.audio.play(SOUND.stepEarth, 1, gain)
    this.hops = count
    for (let i = 0; i < count; i++) {
      const print = this.prints[i]!
      const elapsed = this.spinning ? this.age - i * HOP_MS : 0
      const alpha = 0.86 * clamp((HOPS * HOP_MS - elapsed) / RISE_MS) * clamp((LAND_MS - this.age) / RISE_MS)
      const hit = clamp((this.spinning ? elapsed : this.age - TURN_MS * 0.65) / 240)
      const pulse = this.still ? 0 : 0.25 * Math.sin(hit * Math.PI)
      print
        .setVisible(alpha > 0)
        .setAlpha(alpha)
        .setScale(0.98 + pulse, 0.79 + pulse)
    }
  }

  private gust() {
    const { x, y, depth } = this.vane
    for (let i = 0; i < this.leaves.length; i++) {
      const leaf = this.leaves[i]!
      const progress = (this.age - i * 42) / (LAND_MS - LEAVES * 42)
      if (progress < 0 || progress >= 1) {
        leaf.setVisible(false)
        continue
      }
      const angle = TURN * (progress * 3 + (i % SPIRALS) / SPIRALS + i / LEAVES)
      const radius = 18 + progress * 42
      const lift = 114 * progress + (i % 4) * 5
      const front = Math.sin(angle)
      const phase = (i + Math.floor(this.age / 58)) % this.frames.length
      leaf
        .setVisible(true)
        .setFrame(this.frames[phase]!)
        .setPosition(x + Math.round(radius * Math.cos(angle)), y + Math.round((front * radius) / 2 - lift))
        .setDepth(depth + Math.sign(front))
        .setAlpha(clamp(5 * (1 - progress)))
    }
  }
}
