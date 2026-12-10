import type { AmbientCallSet } from '../constants/audio'

/** The wait before the next far call: anywhere between the set's gaps, from a 0..1 roll. */
export function nextCallGapMs(set: AmbientCallSet, roll: number): number {
  return set.minGapMs + roll * (set.maxGapMs - set.minGapMs)
}

/** Which of the set's calls sounds next, from a 0..1 roll. */
export function pickCall(set: AmbientCallSet, roll: number): string {
  return set.ids[Math.min(set.ids.length - 1, Math.floor(roll * set.ids.length))]!
}
