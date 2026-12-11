import Phaser from 'phaser'
import type { GameAudio } from '../../audio/GameAudio'

/** A button asks for its sound through the scene, so buttons need not know who plays sounds. */
const BUTTON_SOUND_EVENT = 'button-sound'

export function askButtonSound(scene: Phaser.Scene, soundId: string): void {
  scene.events.emit(BUTTON_SOUND_EVENT, soundId)
}

/** Plays the sounds the scene's buttons ask for, until the scene shuts down. */
export function playButtonSounds(scene: Phaser.Scene, audio: GameAudio): void {
  const play = (soundId: string) => audio.play(soundId)
  scene.events.on(BUTTON_SOUND_EVENT, play)
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(BUTTON_SOUND_EVENT, play))
}
