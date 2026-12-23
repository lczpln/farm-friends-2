import { VOICE_DISTANCE, type Vec2 } from '@ff2/shared'
import { VOICE_SOUND } from '../constants/voice'

const { fullTiles, whisperTiles, silentTiles } = VOICE_DISTANCE

/** 0 where a voice is still full, 1 where nothing is heard. */
function shareOfFade(tiles: number): number {
  return Math.min(1, Math.max(0, (tiles - fullTiles) / (silentTiles - fullTiles)))
}

/** Shaped so the fade passes through the whisper's volume at the whisper's distance. */
const FADE_POWER = Math.log(VOICE_SOUND.whisperVolume) / Math.log(1 - shareOfFade(whisperTiles))

/** A voice's volume (0-1) by the distance between the two characters: falls fast at first, then slowly to nothing. */
export function voiceVolume(tiles: number): number {
  return (1 - shareOfFade(tiles)) ** FADE_POWER
}

/** The highest notes left in the voice (Hz): farther sounds more muffled, evenly to the ear. */
export function voiceToneHz(tiles: number): number {
  const { clearHz, farHz } = VOICE_SOUND
  return clearHz * (farHz / clearHz) ** shareOfFade(tiles)
}

/** Which side the voice comes from (-1 left, 1 right) by where the speaker stands from the listener, on screen axes. */
export function voicePan(listener: Readonly<Vec2>, speaker: Readonly<Vec2>): number {
  // Isometric: right on the screen is +x and -y on the ground.
  const right = (speaker.x - listener.x - (speaker.y - listener.y)) / Math.SQRT2
  return Math.min(1, Math.max(-1, right / VOICE_SOUND.panTiles)) * VOICE_SOUND.maxPan
}
