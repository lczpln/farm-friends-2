import type Phaser from 'phaser'
import { LAYOUT } from '../constants/entry'
import { UI_DEPTH } from '../constants/ui'
import { NPC_TALK_DEPTH_OVER_UI } from '../constants/village'
import { DialogBox } from './DialogBox'

/** A voice: one of the dialogue sounds, shifted by semitones for a speaker. */
export interface SpeechVoice {
  id: string
  semitones: number
  speed?: number
}

type Play = (id: string, semitones?: number) => void

/**
 * Opens the speech box at the bottom of the screen for someone in the world (a villager, Danilo on the farm): fixed
 * on the screen over the HUD, typing in their voice. The caller says the lines with `say`. `bottom` (screen px) lifts
 * a box that must leave the HUD's bottom row free (a tour step the player does while it shows); `fitsText` makes the
 * paper only as tall as its text.
 */
export function openSpeechBox(
  scene: Phaser.Scene,
  speaker: string,
  /** Who speaks; null for written words (a note), which type out in silence. */
  voice: SpeechVoice | null,
  play: Play,
  bottom = scene.scale.height - LAYOUT.dialogFromBottom,
  fitsText = false,
): DialogBox {
  const speak = voice ? (semitones: number) => play(voice.id, semitones + voice.semitones) : undefined
  const box = new DialogBox(scene, scene.scale.width / 2, bottom, speaker, speak, fitsText, voice?.speed)
  // Fixed on the screen; each child too, since the input tests a child's own scroll factor.
  box.container.setScrollFactor(0).setDepth(UI_DEPTH + NPC_TALK_DEPTH_OVER_UI)
  for (const child of box.container.list) (child as Phaser.GameObjects.Image).setScrollFactor(0)
  return box
}
