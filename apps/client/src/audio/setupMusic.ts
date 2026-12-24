import { ENTRY_MUSIC, FARM_MUSIC, SETUP_MUSIC_SHARE } from '../constants/audio'
import { DEBUG_LIGHT_MINUTE } from '../debug/debugFlags'
import { brazilMinuteOfDay } from '../world/daylight'
import type { GameAudio } from './GameAudio'
import { isNightMinute } from './PlaceSoundscape'

/**
 * The farm's music of the hour, very soft, while the player makes the farmer and the farm. It plays on between the two
 * screens and into the farm, which takes it over (GameAudio.takeOverMusic). The entry screens come before the server's
 * clock: the device's is close enough.
 */
export function playSetupMusic(
  audio: Pick<GameAudio, 'playAcrossScenes' | 'stopAcrossScenes'>,
  minuteOfDay = DEBUG_LIGHT_MINUTE ?? brazilMinuteOfDay(Date.now()),
): void {
  const wanted = isNightMinute(minuteOfDay) ? FARM_MUSIC.night : FARM_MUSIC.day
  for (const other of [ENTRY_MUSIC, FARM_MUSIC.day, FARM_MUSIC.night]) {
    if (other !== wanted) audio.stopAcrossScenes(other)
  }
  audio.playAcrossScenes(wanted, SETUP_MUSIC_SHARE)
}
