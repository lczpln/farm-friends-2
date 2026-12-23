import { VOICE_MUTES_MAX } from '../constants/voice'
import type { PlayerDoc, PlayerId } from '../player/PlayerDoc'

/**
 * Mutes or unmutes another player's voice for this player alone (#662); friendship and gifts are not touched. Past
 * VOICE_MUTES_MAX the oldest mute goes. Returns whether anything changed.
 */
export function setVoiceMute(doc: Pick<PlayerDoc, 'id' | 'voiceMutes'>, other: PlayerId, muted: boolean): boolean {
  if (other === doc.id || doc.voiceMutes.includes(other) === muted) return false
  const others = doc.voiceMutes.filter((id) => id !== other)
  doc.voiceMutes = muted ? [...others, other].slice(-VOICE_MUTES_MAX) : others
  return true
}
