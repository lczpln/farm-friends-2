import type Phaser from 'phaser'
import { FEEL } from '../../constants/ui'

type Scalable = Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Transform

/** A pressed button shrinks and springs back (call on pointer down). */
export function pressFeel(scene: Phaser.Scene, targets: readonly Scalable[]): void {
  scene.tweens.killTweensOf(targets)
  for (const t of targets) t.setScale(1)
  scene.tweens.add({ targets, scale: FEEL.pressScale, duration: FEEL.pressMs, yoyo: true, ease: 'Quad.easeOut' })
}

/** A value that changed swells and settles. */
export function pulseFeel(scene: Phaser.Scene, targets: readonly Scalable[]): void {
  scene.tweens.killTweensOf(targets)
  for (const t of targets) t.setScale(1)
  scene.tweens.add({ targets, scale: FEEL.pulseScale, duration: FEEL.pulseMs / 2, yoyo: true, ease: 'Quad.easeOut' })
}

/**
 * Counts a shown number from `from` to `to`, calling `show` with whole values. Returns the tween so a newer change
 * can stop it.
 */
export function countUp(
  scene: Phaser.Scene,
  from: number,
  to: number,
  show: (value: number) => void,
): Phaser.Tweens.Tween {
  const counter = { value: from }
  return scene.tweens.add({
    targets: counter,
    value: to,
    duration: FEEL.countUpMs,
    ease: 'Quad.easeOut',
    onUpdate: () => show(Math.round(counter.value)),
    onComplete: () => show(to),
  })
}

/** A short buzz on devices that can (phones); nothing elsewhere. */
export function buzz(ms: number): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(ms)
}
