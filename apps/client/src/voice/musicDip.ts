import { SECOND_MS } from '@ff2/shared'
import { VOICE_MUSIC_DIP } from '../constants/voice'

/** The music's next share of its volume, sliding down while a voice this loud is heard near and back up after. */
export function nextMusicShare(share: number, voiceVolume: number, deltaMs: number): number {
  const target = voiceVolume >= VOICE_MUSIC_DIP.fromVolume ? VOICE_MUSIC_DIP.share : 1
  const step = (VOICE_MUSIC_DIP.perSecond * deltaMs) / SECOND_MS
  return target < share ? Math.max(target, share - step) : Math.min(target, share + step)
}
