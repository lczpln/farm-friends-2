import { describe, expect, it } from 'vitest'
import { pickSound, soundsFor, type SoundManifest } from './soundManifest'

const sound = { kind: 'sfx', loop: false, bus: 'sfx', urls: [] }
const manifest: SoundManifest = {
  sounds: { regar: sound, enxada_1: sound, enxada_2: sound },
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
})
