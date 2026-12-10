import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { BIOMES } from '@ff2/shared'
import { farmSounds, VILLAGE_SOUNDS } from '../constants/audio'
import type { SoundManifest } from './soundManifest'
import { PlaceSoundscape, soundLookAt } from './PlaceSoundscape'

const at = (hour: number, minute = 0) => hour * 60 + minute

describe('place soundscape', () => {
  it('turns to the night look at 18:00 and back to day at 6:00, Brasília time', () => {
    const farm = farmSounds('rio')
    expect(soundLookAt(farm, at(5, 59))).toBe(farm.night)
    expect(soundLookAt(farm, at(6))).toBe(farm.day)
    expect(soundLookAt(farm, at(17, 59))).toBe(farm.day)
    expect(soundLookAt(farm, at(18))).toBe(farm.night)
    expect(soundLookAt(VILLAGE_SOUNDS, at(22)).ambience).toBe('amb_vila_noite')
  })

  it('plays only exported sounds, on every farm biome and in the village', () => {
    const url = new URL('../../public/assets/audio/manifest.json', import.meta.url)
    const manifest = JSON.parse(readFileSync(url, 'utf8')) as SoundManifest
    const places = [...BIOMES.map(farmSounds), VILLAGE_SOUNDS]
    const missing = places
      .flatMap((place) => PlaceSoundscape.soundIds(place))
      .filter((id) => !manifest.sounds[id] && !manifest.variants[id])
    expect(missing).toEqual([])
  })
})
