import { FARM_MSG, type LightningNotice } from '@ff2/shared'
import Phaser from 'phaser'
import { SOUND } from '../constants/audio'
import { HUD_ICON } from '../constants/hud'
import { LIGHT_MAP_DEPTH } from '../constants/lighting'
import { LUCKY_STRIKE as FX } from '../constants/luckyLightning'
import { BOLT, LIGHTNING, WEATHER_AUDIO, WEATHER_SOUND } from '../constants/weather'
import type { Player } from '../entities/Player'
import { onRoomMessage, type ListenableRoom } from '../net/onRoomMessage'
import { prefersReducedMotion } from '../ui/kit/feel'
import { FloatingLabels } from '../ui/kit/FloatingLabels'
import type { ScreenPoint } from '../ui/kit/FlyingIcons'
import { holdStormFlashes, stampBolt } from './Lightning'
import { boltLines } from './lightningLook'

interface Host {
  blocked(): boolean
  play(id: string, pitch?: number, gain?: number): void
  energyCentre(): ScreenPoint
  land(): void
}

const depth = LIGHT_MAP_DEPTH + 4

/** A live strike has its own message. Rejoining with a saved album page never repeats it. */
export class LuckyLightning {
  private readonly labels: FloatingLabels
  busy = false
  inFlight = 0

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly player: Player,
    private readonly host: Host,
  ) {
    this.labels = new FloatingLabels(scene)
  }

  listen(room: ListenableRoom): void {
    const stop = onRoomMessage<LightningNotice>(room, FARM_MSG.lightning, ({ energy }) => {
      this.inFlight = energy
      this.busy = true
      this.begin(energy)
    })
    this.scene.events.once('shutdown', stop)
  }

  feet(): ScreenPoint {
    const { worldView, zoom } = this.scene.cameras.main
    const { x, y } = this.player.sprite
    return { x: (x - worldView.x) * zoom, y: (y - worldView.y) * zoom }
  }

  private begin(energy: number): void {
    const { scene, host } = this
    if (host.blocked()) {
      // A panel can outlast the storm. Acknowledge the gain now and let the album wait.
      this.reward(energy, true)
      return
    }
    const calm = prefersReducedMotion()
    holdStormFlashes(scene, FX.chargeMs + FX.scatterMs + FX.stillMs)
    if (!calm) {
      host.play(SOUND.windChime, 7, 0.6)
      this.charge()
    }
    scene.time.delayedCall(calm ? 0 : FX.chargeMs, () => {
      if (host.blocked()) return this.reward(energy, true)
      host.play(WEATHER_SOUND.thunderNear, 1, WEATHER_AUDIO.nearThunderGain)
      host.play(WEATHER_SOUND.thunderFar, -1, 0.85)
      if (!calm) this.impact()
      scene.time.delayedCall(FX.rewardMs, () => this.reward(energy, calm))
    })
  }

  /** Cold pinpricks converge on the crown as the sky darkens. */
  private charge(): void {
    const { scene, player } = this
    const veil = scene.add.rectangle(0, 0, 1, 1, FX.dim).setScrollFactor(0).setDepth(depth).setAlpha(0)
    const field = scene.add.graphics().setDepth(depth + 1)
    const progress = { t: 0 }
    scene.tweens.add({
      targets: progress,
      t: 1,
      duration: FX.chargeMs,
      ease: 'Quad.easeIn',
      onUpdate: () => {
        const { t } = progress
        veil
          .setPosition(scene.scale.width / 2, scene.scale.height / 2)
          .setSize(scene.scale.width, scene.scale.height)
          .setAlpha(t * FX.dimAlpha)
        field.clear().setPosition(player.sprite.x, player.sprite.y - player.headAboveFoot)
        for (let i = 0; i < FX.sparks / 2; i++) {
          const a = i * 2.4 + t
          const r = FX.reach * (1 - t) * (0.6 + (i % 3) * 0.2)
          star(field, r * Math.cos(a), r * Math.sin(a), BOLT.corePx, BOLT.glow, Math.sqrt(t))
        }
      },
      onComplete: () => {
        veil.destroy()
        field.destroy()
      },
    })
  }

  private impact(): void {
    const { scene, player } = this
    const camera = scene.cameras.main
    const { sprite } = player
    camera.shake(FX.shakeMs, FX.shakePx / camera.width)
    player.hop(FX.hop)
    const light = scene.add
      .rectangle(scene.scale.width / 2, scene.scale.height / 2, scene.scale.width, scene.scale.height, LIGHTNING.colour)
      .setScrollFactor(0)
      .setDepth(depth)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(FX.lightAlpha)
    scene.tweens.add({
      targets: light,
      alpha: 0,
      duration: FX.lightMs,
      ease: 'Quad.easeOut',
      onComplete: () => light.destroy(),
    })

    // Draw once in crown-relative coordinates. The farmer can keep walking under the fading arc.
    const bolt = scene.add.graphics().setDepth(depth + 1)
    const height = Math.max(FX.reach, sprite.y - camera.worldView.y + FX.hop.height)
    const [trunk, ...forks] = boltLines(FX.arcAside, -height, 0, 0, Math.random)
    if (!forks.length) forks.push(boltLines(trunk![2]!, trunk![3]!, -FX.arcAside, -height / 3, Math.random)[0]!)
    stampBolt(bolt.fillStyle(FX.halo, 0.15), trunk!, BOLT.glowPx * 3)
    stampBolt(bolt.fillStyle(BOLT.glow, 0.6), trunk!, BOLT.glowPx + BOLT.corePx)
    for (const fork of forks) stampBolt(bolt.fillStyle(BOLT.glow), fork, BOLT.corePx)
    stampBolt(bolt.fillStyle(BOLT.core), trunk!, BOLT.corePx * 2)
    const track = () => bolt.setPosition(sprite.x, sprite.y - player.headAboveFoot)
    track()
    scene.tweens.add({
      targets: bolt,
      alpha: 0,
      duration: FX.boltMs,
      ease: 'Quad.easeIn',
      onUpdate: track,
      onComplete: () => bolt.destroy(),
    })
    this.scatter()
  }

  private scatter(): void {
    const { scene, player } = this
    const field = scene.add
      .graphics()
      .setDepth(depth + 2)
      .setBlendMode(Phaser.BlendModes.ADD)
    const progress = { t: 0 }
    scene.tweens.add({
      targets: progress,
      t: 1,
      duration: FX.scatterMs,
      onUpdate: () => {
        const { t } = progress
        field.clear().setPosition(player.sprite.x, player.sprite.y - player.headAboveFoot)
        const burst = 1 - Math.min(1, t * 3)
        star(field, 0, 0, Math.ceil(BOLT.glowPx * 2 * burst), FX.glow, burst)
        for (let i = 0; i < FX.sparks; i++) {
          const a = i * 2.4
          const r = FX.reach * (1 - (1 - t) ** 4) * (0.5 + (i % 5) / 8)
          const x = r * Math.cos(a)
          const y = r * Math.sin(a) + FX.reach * t * t
          star(field, x, y, i % 3 ? BOLT.corePx : BOLT.corePx * 2, i % 3 ? FX.glow : FX.spark, 1 - t * t)
        }
      },
      onComplete: () => field.destroy(),
    })
  }

  private reward(energy: number, calm: boolean): void {
    const { scene, host } = this
    const foot = this.feet()
    const at = {
      x: Phaser.Math.Clamp(foot.x, FX.edge, scene.scale.width - FX.edge),
      y: Phaser.Math.Clamp(
        foot.y - this.player.headAboveFoot * scene.cameras.main.zoom - FX.aboveHead,
        FX.edge,
        scene.scale.height - FX.edge,
      ),
    }
    if (host.blocked()) {
      const bar = host.energyCentre()
      at.x = Math.max(FX.edge, bar.x)
      at.y = bar.y + FX.aboveHead * 2
    }
    const message = energy ? '+' + energy : 'Energia cheia'
    if (calm || !energy || host.blocked()) {
      this.labels.rise(message, at, HUD_ICON.energy, FX.stillMs)
      scene.time.delayedCall(FX.stillMs, () => this.land())
    } else {
      this.labels.riseThenFly(
        message,
        at,
        host.energyCentre,
        { icon: HUD_ICON.energy, holdMs: FX.holdMs, flyMs: FX.flyMs },
        { land: () => this.land() },
      )
    }
  }

  private land(): void {
    this.host.play(SOUND.xpIn, 5)
    this.inFlight = 0
    this.busy = false
    this.host.land()
  }
}

function star(
  field: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  size: number,
  colour: number,
  alpha: number,
): void {
  const left = Math.round(x - size / 2)
  const top = Math.round(y - size / 2)
  field
    .fillStyle(colour, alpha)
    .fillRect(left - size, top, size * 3, size)
    .fillRect(left, top - size, size, size * 3)
  field.fillStyle(BOLT.core, alpha).fillRect(left, top, size, size)
}
