import type Phaser from 'phaser'
import type { GameAudio } from './GameAudio'
import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { BIOMES } from '@ff2/shared'
import {
  AREA_MUSIC,
  BREJO_MUSIC,
  farmSounds,
  FOREST_MUSIC,
  mineMusicAt,
  RIVER_MUSIC,
  SOUND,
  TRAIL_MUSIC,
  VILLAGE_SOUNDS,
} from '../constants/audio'
import type { SoundManifest } from './soundManifest'
import { musicAt, PlaceSoundscape, soundLookAt } from './PlaceSoundscape'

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

  it('changes outdoor music at the farm boundaries, including the middle of the Morro dusk bed', () => {
    const hours = [at(5, 59), at(6), at(17, 59), at(18)]
    expect(hours.map((m) => musicAt(FOREST_MUSIC, m))).toEqual(['morro_noite', 'morro_dia', 'morro_dia', 'morro_noite'])
    expect(hours.map((m) => musicAt(TRAIL_MUSIC, m))).toEqual([
      'trilha_noite',
      'trilha_dia',
      'trilha_dia',
      'trilha_noite',
    ])
    expect(hours.map((m) => soundLookAt(VILLAGE_SOUNDS, m).music)).toEqual([
      'vila_noite',
      'vila_dia',
      'vila_dia',
      'vila_noite',
    ])
  })

  it.each([
    [RIVER_MUSIC, 'rio'],
    [BREJO_MUSIC, 'brejo'],
  ] as const)('keeps the waterside pair %s on demand through dawn and dusk', (music, name) => {
    const day = name + '_dia'
    const night = name + '_noite'
    expect([at(5, 59), at(6), at(17, 59), at(18)].map((m) => musicAt(music, m))).toEqual([night, day, day, night])
    expect(AREA_MUSIC.has(day)).toBe(true)
    expect(AREA_MUSIC.has(night)).toBe(true)
  })

  it('changes mine music at floors 16 and 26 and keeps the deep cue beyond 30', () => {
    expect([1, 15, 16, 25, 26, 30, 31].map(mineMusicAt)).toEqual([
      'mina_entrada',
      'mina_entrada',
      'mina_cristais',
      'mina_cristais',
      'mina_profundezas',
      'mina_profundezas',
      'mina_profundezas',
    ])
  })

  it('plays only exported sounds, on every farm biome and in the village', () => {
    const url = new URL('../../public/assets/audio/manifest.json', import.meta.url)
    const manifest = JSON.parse(readFileSync(url, 'utf8')) as SoundManifest
    const places = [...BIOMES.map(farmSounds), VILLAGE_SOUNDS]
    const missing = places
      .flatMap((place) => PlaceSoundscape.soundIds(place))
      .filter((id) => !manifest.sounds[id] && !manifest.variants[id])
    expect(missing).toEqual([])
    expect(AREA_MUSIC.size).toBe(13)
    for (const id of AREA_MUSIC) {
      expect(manifest.sounds[id], id).toMatchObject({ kind: 'music', bus: 'music', loop: true })
    }
  })
})

function listen() {
  const remove = vi.fn()
  const delayedCall = vi.fn(() => ({ remove }))
  const audio = { playMusic: vi.fn(), playAmbience: vi.fn() }
  const scene = { time: { delayedCall } }
  const sounds = farmSounds('campo')
  const place = new PlaceSoundscape(scene as unknown as Phaser.Scene, audio as unknown as GameAudio, sounds)
  return { place, audio, sounds, remove, delayedCall }
}

it('replaces outdoor calls and ambience only once on entry, keeping the farm music across the door', () => {
  const { place, audio, sounds, remove, delayedCall } = listen()
  place.updateHour(at(10))
  place.updateHour(at(10), SOUND.greenhouse)
  place.updateHour(at(11), SOUND.greenhouse)
  expect(remove).toHaveBeenCalledOnce()
  expect(delayedCall).toHaveBeenCalledOnce()
  place.updateHour(at(11))
  expect(audio.playMusic.mock.calls).toEqual([[sounds.day.music]])
  expect(audio.playAmbience.mock.calls).toEqual([[sounds.day.ambience], ['estufa'], [sounds.day.ambience]])
  expect(delayedCall).toHaveBeenCalledTimes(2)
})

it('starts directly indoors on reconnect, follows dusk and restores the correct night ambience', () => {
  const { place, audio, sounds, delayedCall } = listen()
  place.updateHour(at(17, 59), SOUND.greenhouse)
  place.updateHour(at(18), SOUND.greenhouse)
  expect(delayedCall).not.toHaveBeenCalled()
  expect(audio.playMusic.mock.calls).toEqual([[sounds.day.music], [sounds.night.music]])
  place.updateHour(at(18))
  expect(audio.playAmbience.mock.calls).toEqual([['estufa'], [sounds.night.ambience]])
  expect(delayedCall).toHaveBeenCalledOnce()
})
