import type Phaser from 'phaser'
import { FEEL } from '../../constants/ui'

type Scalable = Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Transform

/** Whether the user prefers reduced motion. */
export const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true

/** A pressed button shrinks and springs back (call on pointer down). */
export function pressFeel(scene: Phaser.Scene, targets: readonly Scalable[], base = 1): void {
  scene.tweens.killTweensOf(targets)
  for (const t of targets) t.setScale(base)
  scene.tweens.add({ targets, scale: base * FEEL.pressScale, duration: FEEL.pressMs, yoyo: true, ease: 'Quad.easeOut' })
}

/** A value that changed swells and settles. */
export function pulseFeel(scene: Phaser.Scene, targets: readonly Scalable[], base = 1): void {
  scene.tweens.killTweensOf(targets)
  for (const t of targets) t.setScale(base)
  scene.tweens.add({
    targets,
    scale: base * FEEL.pulseScale,
    duration: FEEL.pulseMs / 2,
    yoyo: true,
    ease: 'Quad.easeOut',
  })
}

/** Something laid on a paper comes down on it from a little above, by whole px so the pixel art stays on its grid. */
export function dropFeel(scene: Phaser.Scene, target: Scalable, look: { above: number; ms: number }): void {
  if (prefersReducedMotion()) return
  const home = target.y
  const fall = { above: look.above }
  target.y = home - look.above
  scene.tweens.add({
    targets: fall,
    above: 0,
    duration: look.ms,
    ease: 'Quad.easeIn',
    onUpdate: () => (target.y = home - Math.round(fall.above)),
  })
}

/** When a count starts rolling and how long it rolls (ms). */
export interface CountTiming {
  delayMs: number
  durationMs: number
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
  timing: CountTiming = { delayMs: 0, durationMs: FEEL.countUpMs },
): Phaser.Tweens.Tween {
  const counter = { value: from }
  return scene.tweens.add({
    targets: counter,
    value: to,
    delay: timing.delayMs,
    duration: timing.durationMs,
    ease: 'Quad.easeOut',
    onUpdate: () => show(Math.round(counter.value)),
    onComplete: () => show(to),
  })
}

/** A short buzz on devices that can (phones); nothing elsewhere. */
export function buzz(ms: number): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(ms)
}

/** A thing in the world takes an action: it squashes from its foot (its origin) and springs back. */
export function squashFeel(
  scene: Phaser.Scene,
  target: Scalable,
  look: { scaleX: number; scaleY: number; ms: number },
): void {
  scene.tweens.killTweensOf(target)
  target.setScale(1)
  scene.tweens.add({
    targets: target,
    scaleX: look.scaleX,
    scaleY: look.scaleY,
    duration: look.ms,
    yoyo: true,
    ease: 'Quad.easeOut',
    onComplete: () => target.setScale(1),
  })
}

/** Something that must be filled shakes sideways (a refused "Pronto" shakes the empty name field) and settles back. */
export function shakeFeel(
  scene: Phaser.Scene,
  targets: readonly Scalable[],
  look: { px: number; swings: number; ms: number },
  onComplete?: () => void,
): Phaser.Tweens.Tween {
  const homes = targets.map((target) => target.x)
  const swing = { t: 0 }
  return scene.tweens.add({
    targets: swing,
    t: 1,
    duration: look.ms,
    onUpdate: () => {
      // A sine that fades out: whole px, so the pixel art stays on its grid.
      const offset = Math.round(Math.sin(swing.t * Math.PI * 2 * look.swings) * look.px * (1 - swing.t))
      targets.forEach((target, i) => (target.x = homes[i]! + offset))
    },
    onComplete: () => {
      targets.forEach((target, i) => (target.x = homes[i]!))
      onComplete?.()
    },
  })
}
