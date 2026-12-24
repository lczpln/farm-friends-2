import type Phaser from 'phaser'
import type { JarSound } from '../constants/porchJar'

export type PlaySound = (id: string, semitones?: number, gain?: number) => void

/** Plays each of `sounds` at its own moment from now. */
export function playJarSounds(scene: Phaser.Scene, sounds: readonly JarSound[], play: PlaySound): void {
  for (const { id, pitch, gain, afterMs } of sounds) {
    if (afterMs > 0) scene.time.delayedCall(afterMs, () => play(id, pitch, gain))
    else play(id, pitch, gain)
  }
}
