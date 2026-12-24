import { describe, expect, it } from 'vitest'
import { SOUND_LEVELS } from '../constants/audio'
import { busGain, DEFAULT_SOUND_SETTINGS, groupOfBus, readSoundSettings, withLevel } from './soundSettings'

describe('sound settings', () => {
  it('puts every bus the export knows in a group, unknown buses with the effects', () => {
    expect(groupOfBus('music')).toBe('music')
    expect(groupOfBus('ambience')).toBe('ambience')
    for (const bus of ['sfx', 'ui', 'jingle', 'voice', undefined]) expect(groupOfBus(bus)).toBe('effects')
  })

  it('scales a bus by its group level and silences everything when sound is off', () => {
    const half = withLevel(DEFAULT_SOUND_SETTINGS, 'music', 2)
    expect(busGain(half, 'music')).toBe(2 / SOUND_LEVELS)
    expect(busGain(half, 'sfx')).toBe(1)
    expect(busGain({ ...half, on: false }, 'sfx')).toBe(0)
  })

  it('keeps levels in whole steps inside the range', () => {
    expect(withLevel(DEFAULT_SOUND_SETTINGS, 'effects', 99).levels.effects).toBe(SOUND_LEVELS)
    expect(withLevel(DEFAULT_SOUND_SETTINGS, 'effects', -1).levels.effects).toBe(0)
    expect(withLevel(DEFAULT_SOUND_SETTINGS, 'effects', 1.6).levels.effects).toBe(2)
  })

  it('keeps voice on for settings saved before it had a switch, and off once turned off', () => {
    expect(readSoundSettings('{"on":true,"levels":{"voice":2}}')).toMatchObject({ voiceOn: true, levels: { voice: 2 } })
    expect(readSoundSettings(JSON.stringify({ ...DEFAULT_SOUND_SETTINGS, voiceOn: false })).voiceOn).toBe(false)
  })

  it('reads saved settings back and falls back to the defaults on anything broken', () => {
    const saved = withLevel({ ...DEFAULT_SOUND_SETTINGS, on: false }, 'ambience', 1)
    expect(readSoundSettings(JSON.stringify(saved))).toEqual(saved)
    expect(readSoundSettings('{"levels":{"music":"loud"}}')).toEqual(DEFAULT_SOUND_SETTINGS)
    expect(readSoundSettings('not json')).toEqual(DEFAULT_SOUND_SETTINGS)
    expect(readSoundSettings(null)).toEqual(DEFAULT_SOUND_SETTINGS)
  })
})
