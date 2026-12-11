import { SOUND_LEVELS } from '../../constants/audio'

/**
 * The level a touch on a volume's slot asks for, from where it is along the fill (0 at its left, 1 at its right): the
 * segment under the finger and those before it light up. A tap on the top lit segment turns it off, so the first
 * segment can go back to silence; a drag just follows the finger.
 */
export function volumeLevelAt(share: number, current: number, isTap: boolean): number {
  const touched = Math.min(SOUND_LEVELS, Math.max(0, Math.ceil(share * SOUND_LEVELS)))
  if (isTap && touched === current) return touched - 1
  return touched
}
