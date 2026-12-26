import { vec2 } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { FIGURE_TRACK, REMOTE_DELAY_MS } from '../constants/net'
import { FigureTrack } from './FigureTrack'

const FRAME_MS = 10
const PATCH_MS = 50
const LAG_MS = 360

/** Plays the track frame by frame up to `until`; every frame's place. */
function playTo(track: FigureTrack, from: number, until: number) {
  const seen = []
  for (let now = from + FRAME_MS; now <= until; now += FRAME_MS) seen.push({ now, ...track.play(now) })
  return seen
}

describe('where another player is shown', () => {
  it('waits out the swing where they stood, then walks the way they walked, never back', () => {
    const track = new FigureTrack(0, vec2(5, 5), 'down')
    playTo(track, 0, 1000)
    track.fallBehind(LAG_MS, 2000)
    // They walk on 160 ms after the blow is told.
    const leftAt = 1160
    for (let i = 0; i <= 10; i++) track.take(leftAt + i * PATCH_MS, vec2(5 + i * 0.1, 5), 'right')
    const seen = playTo(track, 1000, 2500)
    const walkedFrom = seen.find(({ moving }) => moving)!.now
    expect(walkedFrom).toBeGreaterThanOrEqual(leftAt + LAG_MS - PATCH_MS)
    for (let i = 1; i < seen.length; i++) expect(seen[i]!.x).toBeGreaterThanOrEqual(seen[i - 1]!.x)
    expect(seen.at(-1)).toMatchObject({ x: 6, moving: false })
  })

  it('catches up once the work is over', () => {
    const track = new FigureTrack(0, vec2(0, 0), 'down')
    track.play(0)
    track.fallBehind(LAG_MS, 500)
    playTo(track, 0, 500)
    expect(track.isBehind).toBe(true)
    playTo(track, 500, 500 + (LAG_MS - REMOTE_DELAY_MS) / FIGURE_TRACK.catchUpShare + FRAME_MS)
    expect(track.isBehind).toBe(false)
  })

  it('sets off from where they stood after a long rest, with no jump', () => {
    const track = new FigureTrack(0, vec2(0, 0), 'down')
    playTo(track, 0, 3000)
    track.take(3000, vec2(0.2, 0), 'right')
    const [first] = playTo(track, 3000, 3000 + FRAME_MS)
    expect(first!.x).toBeLessThan(0.1)
  })
})
