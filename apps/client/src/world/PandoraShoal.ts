import { tileToWorld, vec2, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { DEPTH } from '../constants/depth'
import { EFFECT } from '../constants/effects'
import { addStripAnimation, PLAY_ONCE } from '../entities/asepriteSheet'
import { addIcon } from '../ui/icons'
import { prefersReducedMotion } from '../ui/kit/feel'

/** In tiles from the bridge's landing. The water narrows to a single row past the reeds. */
const ARM = { below: 4.18, split: 2.37, angle: Math.atan(0.5) }
const BEAT = { bug: 2700, strike: 4100, split: 4540, scatter: 5900, end: 8300 }
// Start offsets, spread across the channel, distance along it, scale. Tail, middle pair, head.
const SCHOOL = [
  [-34, -5, -45, 0.94],
  [-12, 10, -55, 0.86],
  [9, -11, 75, 0.95],
  [32, 6, 94, 0.92],
] as const
const ramp = (time: number, from: number, to: number) => Math.max(0, Math.min(1, (time - from) / (to - from)))

/** A local sighting. All five shadows stay below the planks, with no hit boxes or changes to fishing. */
export function showPandoraShoal(scene: Phaser.Scene, bridge: Vec2, audio: GameAudio, witnessed: () => void): void {
  const still = prefersReducedMotion()
  const fish = (scale: number) =>
    addIcon(scene, 0, 0, 'sombra-pintado')
      .setDepth(DEPTH.waterLife)
      .setFlipX(true)
      .setScale(scale, scale * 0.72)
      .setTint(0x586a8a)
      .setAlpha(0)
  const giant = fish(2.65)
  const shoal = SCHOOL.map((member) => fish(member[3]))
  const bug = addIcon(scene, 0, 0, 'libelula-pandora').setDepth(DEPTH.waterLife).setAlpha(0)
  const centre = tileToWorld(bridge.x + ARM.split, bridge.y + ARM.below, vec2())
  let surfaced = false
  scene.tweens.addCounter({
    from: 0,
    to: BEAT.end,
    duration: BEAT.end,
    onUpdate: (tween) => {
      const ms = tween.getValue() ?? 0
      const swim = still ? 1 : 1 - (1 - ramp(ms, 150, 3400)) ** 2
      const stroke = still ? 0 : Math.sin(ms / 135)
      const lunge = ramp(ms, BEAT.strike, BEAT.split)
      const split = ramp(ms, BEAT.split, BEAT.split + 350)
      const drift = ramp(ms, BEAT.scatter, BEAT.end)
      const x = centre.x - (1 - swim) * 86
      const y = centre.y - (1 - swim) * 43
      giant
        .setPosition(x, y + stroke)
        .setRotation(ARM.angle + stroke * 0.045 + (still ? 0 : lunge * 0.15))
        .setAlpha(0.82 * ramp(ms, 100, 1000) * (1 - split))
      const dive = still ? 1 : ramp(ms, BEAT.bug, BEAT.strike)
      bug
        .setPosition(x - 30 + (1 - dive) * 52 - 28 * drift, y - 32 - (1 - dive) * 27 + stroke * 2 - 46 * drift)
        .setAlpha(ramp(ms, BEAT.bug, BEAT.bug + 300) * (1 - ramp(ms, BEAT.scatter, BEAT.scatter + 1200)))
        .setScale(1, still ? 1 : 0.5 + 0.6 * Math.abs(Math.sin(ms / 70)))
      if (ms < BEAT.strike) return
      if (!surfaced && ms >= BEAT.split) {
        surfaced = true
        if (!still && addStripAnimation(scene, EFFECT.fishRing.key, PLAY_ONCE)) {
          const ring = scene.add
            .sprite(x - 28, y - 23, EFFECT.fishRing.key)
            .setOrigin(...EFFECT.fishRing.origin)
            .setDepth(DEPTH.waterLife)
          ring.once('animationcomplete', () => ring.destroy()).play({ key: EFFECT.fishRing.key, repeat: PLAY_ONCE })
        }
        audio.play(SOUND.bobberSplash, 4, 0.45)
        scene.time.delayedCall(450, () => {
          // If they walked away, another visit can still reveal the shoal.
          if (!scene.cameras.main.worldView.contains(x, y)) return
          audio.play(SOUND.cat)
          witnessed()
        })
      }
      const flee = still ? 0 : drift
      shoal.forEach((shadow, i) => {
        const tail = i === 0
        const left = i < 2
        const [start, across, distance] = SCHOOL[i]!
        const along = start + distance * flee
        const rise = tail && !still ? 6 * Math.sin(lunge * Math.PI) : 0
        shadow
          .setPosition(x + along, y + along / 2 + across + stroke - rise)
          .setFlipX(!left)
          .setRotation(ARM.angle + stroke * 0.09 + rise * 0.1)
          .setAlpha(0.92 * (tail ? lunge : split) * (1 - ramp(drift, 0.6, 1)))
      })
    },
    onComplete: () => {
      for (const image of [giant, bug, ...shoal]) image.destroy()
    },
  })
}
