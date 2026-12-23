import { tileToWorld, vec2, VOICE_DISTANCE } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { VOICE_SOUND } from '../constants/voice'
import { voicePan, voiceToneHz, voiceVolume } from './voiceDistance'

const { fullTiles, whisperTiles, silentTiles } = VOICE_DISTANCE

describe('voice by distance', () => {
  it('is full up close, a whisper at the whisper distance and nothing from the silent one on', () => {
    expect([0, fullTiles].map(voiceVolume)).toEqual([1, 1])
    expect(voiceVolume(whisperTiles)).toBeCloseTo(VOICE_SOUND.whisperVolume)
    expect([silentTiles, silentTiles * 3].map(voiceVolume)).toEqual([0, 0])
  })

  it('always falls with distance, faster at first', () => {
    const volumes = Array.from({ length: silentTiles - fullTiles + 1 }, (_, i) => voiceVolume(fullTiles + i))
    const drops = volumes.slice(1).map((volume, i) => volumes[i]! - volume)
    drops.forEach((drop, i) => expect(drop).toBeLessThan(i === 0 ? 1 : drops[i - 1]!))
    expect(drops.every((drop) => drop > 0)).toBe(true)
  })

  it('loses its high notes on the way', () => {
    expect(voiceToneHz(0)).toBe(VOICE_SOUND.clearHz)
    expect(voiceToneHz(silentTiles)).toBeCloseTo(VOICE_SOUND.farHz)
    expect(voiceToneHz(whisperTiles)).toBeLessThan(voiceToneHz(fullTiles + 1))
  })

  it('comes from the side the speaker is drawn on, never from one ear alone', () => {
    const me = { x: 10, y: 10 }
    for (const at of [
      { x: 14, y: 10 },
      { x: 10, y: 14 },
      { x: 40, y: 0 },
    ]) {
      const onScreen = tileToWorld(at.x, at.y, vec2()).x - tileToWorld(me.x, me.y, vec2()).x
      expect(Math.sign(voicePan(me, at))).toBe(Math.sign(onScreen))
    }
    expect(voicePan(me, { x: 12, y: 12 })).toBeCloseTo(0)
    expect(voicePan(me, { x: 90, y: 0 })).toBe(VOICE_SOUND.maxPan)
  })
})
