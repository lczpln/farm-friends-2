import type { MediaChannel } from '../audio/mediaUnlock'
import { GAME_UNDER_MIC } from '../constants/voice'

/**
 * The phone's media channel, which also lowers everything the game plays while the microphone is open (Lucas
 * 2026-12-26). It starts as the microphone is asked for, not once it opens: an iPhone goes over to its volume for calls,
 * often a louder one, before the player even answers the browser. `volume` is the game's one volume; the players'
 * voices don't pass through it.
 */
export function lowerGameWhileCapturing(
  channel: MediaChannel,
  volume: Pick<AudioParam, 'setTargetAtTime'>,
  now: () => number,
): MediaChannel {
  return {
    setCapturing: (capturing) => {
      channel.setCapturing(capturing)
      if (capturing) volume.setTargetAtTime(GAME_UNDER_MIC.share, now(), GAME_UNDER_MIC.lowerSeconds)
      else volume.setTargetAtTime(1, now(), GAME_UNDER_MIC.riseSeconds)
    },
  }
}
