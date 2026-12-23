import { REPUTATION_MAX, REPUTATION_MIN } from '@ff2/shared'

export interface TrackSpan {
  /** The marker's middle, held whole inside the track. */
  marker: number
  /** The coloured stretch between zero and the score, from its left. */
  fillFrom: number
  fillTo: number
}

/** Where a score stands on a track that starts at `left`: -100 at its left end, 0 in the middle, +100 at its right. */
export function trackSpan(score: number, left: number, width: number, markerWidth: number): TrackSpan {
  const at = left + Math.round(((score - REPUTATION_MIN) / (REPUTATION_MAX - REPUTATION_MIN)) * width)
  const zero = left + Math.round(width / 2)
  const half = Math.ceil(markerWidth / 2)
  return {
    marker: Math.max(left + half, Math.min(left + width - half, at)),
    fillFrom: Math.min(at, zero),
    fillTo: Math.max(at, zero),
  }
}

/** "+60", "-60" or "0". */
export function signed(score: number): string {
  return score > 0 ? `+${score}` : String(score)
}
