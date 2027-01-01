import type { NpcId } from '@ff2/shared'
import type { SpeechVoice } from '../audio/dialogVoice'
import { NPC_VOICE } from './audio'

const SEMITONES_PER_OCTAVE = 12
const HIGH_VOICE_PITCH = 3
/** A higher voice also speaks faster. */
const HIGH_VOICE_SPEED = 2 ** (HIGH_VOICE_PITCH / SEMITONES_PER_OCTAVE)
const HIGH_VOICE: SpeechVoice = { id: NPC_VOICE.aunt, semitones: HIGH_VOICE_PITCH, speed: HIGH_VOICE_SPEED }

/**
 * Every NPC's voice, wherever they speak: a syllable family and a pitch step (semitones) on top of the line's own. Dona
 * Cida, Ana and Patricia share Tia Lurdinha's syllables.
 */
export const NPC_VOICES: Readonly<Record<NpcId, SpeechVoice>> = {
  patricia: HIGH_VOICE,
  lurdinha: { id: NPC_VOICE.aunt, semitones: 0 },
  cida: { id: NPC_VOICE.aunt, semitones: -2 },
  ana: HIGH_VOICE,
  cedinho: { id: NPC_VOICE.uncle, semitones: 0 },
  // His father's voice, younger and in more of a hurry.
  guilherme: { id: NPC_VOICE.uncle, semitones: 4, speed: HIGH_VOICE_SPEED },
  // The market voice: the fair is Tia Lurdinha's now, so it was free.
  danilo: { id: NPC_VOICE.market, semitones: 0 },
  // A little higher than Tio Cedinho.
  wilso: { id: NPC_VOICE.uncle, semitones: 2 },
}
