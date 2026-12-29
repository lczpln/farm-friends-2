import Phaser from 'phaser'
import { FOOTPRINT_HALF_SIZE_TILES, onRiverStones, tileToWorld, vec2, type CollisionGrid, type Vec2 } from '@ff2/shared'
import type { GameAudio } from '../../audio/GameAudio'
import { SOUND } from '../../constants/audio'
import { DEPTH } from '../../constants/depth'
import type { Player } from '../../entities/Player'
import { prefersReducedMotion } from '../../ui/kit/feel'
import { ripple, showRows, sprite, type Image } from './MarshAtlas'

/** Art px and ms of the way out of the water. */
const LEAP = {
  /** How deep the water stands on the farmer: up to the waist. */
  depth: 14,
  lapMs: 1100,
  /** A moment in the water, so it is seen before the leap. */
  waitMs: 520,
  crouch: { px: 5, ms: 130 },
  flyMs: 430,
  height: 30,
  splashMs: 640,
  ringsAfterMs: 170,
  /** The splash keeps off the bank's grass. */
  splashUpPx: 3,
  land: { scaleY: 0.86, ms: 90 },
  /** Dry land: the farmer shakes the water off. */
  shake: { turns: ['left', 'right', 'left', 'right', 'down'], ms: 85, afterMs: 150 },
  /**
   * Shaken off to both sides in the drawn splash's light tones, each at a moment of its own, from the hair down to the
   * shoulders.
   */
  drops: {
    most: 9,
    colours: [0xf0fdfd, 0xdae8e9, 0xd1dedf],
    sizePx: [1, 3],
    afterMs: [0, 80],
    fromFootPx: [24, 40],
    startPx: [8, 12],
    outPx: [8, 24],
    risePx: [1, 6],
    fallPx: 30,
    fallMs: [300, 460],
  },
} as const

/** Whether a farmer stands where the crossing lies under the water, the tide being in. */
export function isInTheWater({ x, y }: Readonly<Vec2>, bank: CollisionGrid): boolean {
  return onRiverStones(x, y) && bank.isSquareBlocked(x, y, FOOTPRINT_HALF_SIZE_TILES)
}

/** A farmer saved where the crossing now lies stands in the water and leaps out to the bank. */
export class BankLeap {
  private readonly laps: Image
  private readonly foot = vec2()
  private readonly startedAt: number
  private wading = true
  done = false

  static of(scene: Phaser.Scene, player: Player, bank: CollisionGrid, audio: GameAudio): BankLeap | undefined {
    const { x, y } = player.position
    if (!isInTheWater(player.position, bank)) return undefined
    // The nearest place where the whole foot is on the bank's first dry cell.
    return new BankLeap(scene, player, vec2(x, Math.ceil(y) + FOOTPRINT_HALF_SIZE_TILES), audio)
  }

  private constructor(
    private readonly scene: Phaser.Scene,
    private readonly player: Player,
    private readonly to: Vec2,
    private readonly audio: GameAudio,
  ) {
    audio.load([SOUND.bobberSplash, SOUND.drawWater])
    tileToWorld(player.position.x, player.position.y, this.foot)
    this.startedAt = scene.time.now
    this.laps = sprite(scene, 'onda', this.foot, DEPTH.groundMarkers)
    player.setLift(-LEAP.depth)
    // Also under the loading picture as it fades, when the river itself stands still.
    scene.events.on(Phaser.Scenes.Events.POST_UPDATE, this.update, this)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.unwatch())
  }

  /** After the walker has drawn the farmer: only what is over the water shows. */
  private update(): void {
    if (!this.wading) return
    const figure = this.player.sprite
    showRows(figure, 0, figure.displayOriginY + this.foot.y - figure.y)
    ripple(this.laps, this.foot.x, this.foot.y, ((this.scene.time.now - this.startedAt) % LEAP.lapMs) / LEAP.lapMs)
  }

  start(): void {
    const from = { ...this.player.position }
    if (prefersReducedMotion()) {
      this.dry()
      this.player.setLift(0)
      this.player.placeAt(this.to.x, this.to.y)
      this.done = true
      return
    }
    const { player, scene } = this
    const move = { sink: 0, t: 0 }
    player.face(this.to.x, this.to.y)
    scene.tweens.chain({
      targets: move,
      tweens: [
        {
          sink: LEAP.crouch.px,
          delay: LEAP.waitMs,
          duration: LEAP.crouch.ms,
          ease: 'Quad.easeOut',
          onUpdate: () => player.setLift(-LEAP.depth - move.sink),
        },
        {
          t: 1,
          duration: LEAP.flyMs,
          // The arc is the height's own sine: an even pace lands with weight.
          ease: 'Linear',
          onStart: () => this.splash(),
          onUpdate: () => {
            const { t } = move
            player.placeAt(Phaser.Math.Linear(from.x, this.to.x, t), Phaser.Math.Linear(from.y, this.to.y, t))
            const lift = Phaser.Math.Linear(-LEAP.depth - LEAP.crouch.px, 0, t) + Math.sin(t * Math.PI) * LEAP.height
            player.setLift(lift)
            if (lift >= 0 && this.wading) this.dry()
          },
          onComplete: () => this.land(),
        },
      ],
    })
  }

  private unwatch(): void {
    this.scene.events.off(Phaser.Scenes.Events.POST_UPDATE, this.update, this)
  }

  private dry(): void {
    this.wading = false
    this.unwatch()
    this.laps.destroy()
    this.player.sprite.setCrop()
  }

  private splash(): void {
    this.audio.play(SOUND.bobberSplash)
    const { x, y } = this.foot
    this.rings(x, y - LEAP.splashUpPx, 0, true)
    this.rings(x, y - LEAP.splashUpPx, LEAP.ringsAfterMs, false)
  }

  private rings(x: number, y: number, delay: number, splash: boolean): void {
    const image = sprite(this.scene, splash ? 'respingo' : 'onda', vec2(x, y), DEPTH.farmerGhost + 1).setVisible(false)
    if (!splash) image.setDepth(DEPTH.groundMarkers)
    const run = { t: 0 }
    this.scene.tweens.add({
      targets: run,
      t: 1,
      delay,
      duration: LEAP.splashMs,
      onUpdate: () => ripple(image, x, y, run.t, splash),
      onComplete: () => image.destroy(),
    })
  }

  private shakeDrops(x: number, footY: number): void {
    const { most, colours, sizePx, afterMs, fromFootPx, startPx, outPx, risePx, fallPx, fallMs } = LEAP.drops
    const { Between, Linear } = Phaser.Math
    for (let i = 0; i < most; i++) {
      const side = i % 2 ? 1 : -1
      const [size, start, out, rise] = [Between(...sizePx), Between(...startPx), Between(...outPx), Between(...risePx)]
      const y = footY - Between(...fromFootPx)
      const drop = this.scene.add
        .rectangle(0, 0, size, size, colours[i % colours.length])
        .setDepth(DEPTH.farmerGhost + 2)
        .setVisible(false)
      const fall = { t: 0 }
      this.scene.tweens.add({
        targets: fall,
        t: 1,
        delay: Between(...afterMs),
        duration: Between(...fallMs),
        onUpdate: () => {
          const { t } = fall
          drop
            .setPosition(
              Math.round(x + side * Linear(start, start + out, t)),
              Math.round(y - Math.sin(t * Math.PI) * rise + t * t * fallPx),
            )
            .setVisible(true)
        },
        onComplete: () => drop.destroy(),
      })
    }
  }

  private land(): void {
    const { player, scene } = this
    player.setLift(0)
    player.placeAt(this.to.x, this.to.y)
    const figure = player.sprite
    scene.tweens.add({
      targets: figure,
      scaleY: LEAP.land.scaleY,
      duration: LEAP.land.ms,
      yoyo: true,
      ease: 'Quad.easeOut',
    })
    const { turns, ms, afterMs } = LEAP.shake
    scene.time.delayedCall(afterMs, () => this.audio.play(SOUND.drawWater))
    turns.forEach((facing, i) =>
      scene.time.delayedCall(afterMs + LEAP.land.ms + i * ms, () => {
        player.turnTo(facing)
        if (i === 0 || i === 2) this.shakeDrops(figure.x, figure.y)
        if (i === turns.length - 1) this.done = true
      }),
    )
  }
}
