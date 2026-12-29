import Phaser from 'phaser'
import { FOOTPRINT_HALF_SIZE_TILES, onRiverStones, tileToWorld, vec2, type CollisionGrid, type Vec2 } from '@ff2/shared'
import type { GameAudio } from '../../audio/GameAudio'
import { SOUND } from '../../constants/audio'
import { DEPTH } from '../../constants/depth'
import { EFFECT } from '../../constants/effects'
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
  land: { scaleY: 0.86, ms: 90 },
  /** Dry land: the farmer shakes the water off. */
  shake: { turns: ['left', 'right', 'left', 'right', 'down'], ms: 85, afterMs: 150 },
  drops: { most: 8, startPx: 11, spreadPx: 17, risePx: 13, fallMs: 430 },
} as const

/** A farmer saved where the crossing now lies stands in the water and leaps out to the bank. */
export class BankLeap {
  private readonly laps: Image
  private readonly foot = vec2()
  private readonly startedAt: number
  private wading = true
  done = false

  static of(scene: Phaser.Scene, player: Player, bank: CollisionGrid, audio: GameAudio): BankLeap | undefined {
    const { x, y } = player.position
    if (!onRiverStones(x, y) || !bank.isSquareBlocked(x, y, FOOTPRINT_HALF_SIZE_TILES)) return undefined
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
          ease: 'Sine.easeInOut',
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
    this.rings(x, y, 0, true)
    this.rings(x, y + 1, LEAP.ringsAfterMs, false)
    this.throwDrops(x, y - 8)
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

  private throwDrops(x: number, y: number): void {
    const { most, startPx, spreadPx, risePx, fallMs } = LEAP.drops
    for (let i = 0; i < most; i++) {
      const half = Math.ceil(most / 2)
      const side = (i < half ? -1 : 1) * (0.55 + (0.45 * (i % half)) / (half - 1))
      const drop = this.scene.add.image(x + side * startPx, y, EFFECT.drop.key).setDepth(DEPTH.farmerGhost + 2)
      const fall = { t: 0 }
      this.scene.tweens.add({
        targets: fall,
        t: 1,
        duration: fallMs + (i % 3) * 60,
        onUpdate: () => {
          const { t } = fall
          const rise = Math.sin(t * Math.PI) * (risePx + (i % 2) * 7) - t * t * 12
          drop
            .setPosition(Math.round(x + side * (startPx + spreadPx * t)), Math.round(y - rise))
            .setAlpha(t > 0.8 ? 0.5 : 1)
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
        if (i === 0 || i === 2) this.throwDrops(figure.x, figure.y - 30)
        if (i === turns.length - 1) this.done = true
      }),
    )
  }
}
