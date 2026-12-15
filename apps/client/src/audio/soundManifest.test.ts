import { describe, expect, it } from 'vitest'
import { audioSource, pickSound, soundsFor, type SoundManifest } from './soundManifest'

const sfx = { kind: 'sfx', loop: false, bus: 'sfx', urls: ['audio/sfx/regar.ogg', 'audio/sfx/regar.m4a'] }
const music = { kind: 'music', loop: true, bus: 'music', urls: ['audio/music/tema.m4a'] }
const manifest: SoundManifest = {
  sounds: { regar: sfx, enxada_1: sfx, enxada_2: sfx, tema: music },
  variants: { enxada: ['enxada_1', 'enxada_2'] },
}

describe('sound manifest', () => {
  it('picks a variant of a family at random, or the sound itself', () => {
    expect(pickSound(manifest, 'enxada', () => 0.99)).toBe('enxada_2')
    expect(pickSound(manifest, 'regar')).toBe('regar')
    expect(pickSound(manifest, 'nada')).toBeUndefined()
  })

  it('lists the files to load, families expanded and unknown ids left out', () => {
    expect(soundsFor(manifest, ['enxada', 'regar', 'nada', 'regar'])).toEqual(['enxada_1', 'enxada_2', 'regar'])
  })

  it('returns the single URL directly for single-format audio and the list when several exist', () => {
    expect(audioSource(manifest, 'tema')).toBe('audio/music/tema.m4a')
    expect(audioSource(manifest, 'regar')).toEqual(['audio/sfx/regar.ogg', 'audio/sfx/regar.m4a'])
    expect(audioSource(manifest, 'nada')).toBeUndefined()
  })
})
