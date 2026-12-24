import { SOUND_GROUP_OF_BUS, SOUND_LEVELS, type SoundGroup } from '../constants/audio'

/**
 * The player's sound choices from the menu under the Nível medal: sound on or off, and a level per group (music,
 * ambience, effects, other players' voices) in whole steps from 0 to `SOUND_LEVELS`.
 */
export interface SoundSettings {
  on: boolean
  /** The voice chat: hearing who is near needs no microphone, so it is on until the player turns it off (#696). */
  voiceOn: boolean
  levels: Readonly<Record<SoundGroup, number>>
}

export const DEFAULT_SOUND_SETTINGS: SoundSettings = {
  on: true,
  voiceOn: true,
  levels: { music: SOUND_LEVELS, ambience: SOUND_LEVELS, effects: SOUND_LEVELS, voice: SOUND_LEVELS },
}

/** The group a bus belongs to; a bus not listed is an effect (a new bus is never louder than the effects). */
export function groupOfBus(bus: string | undefined): SoundGroup {
  return (bus !== undefined && SOUND_GROUP_OF_BUS[bus]) || 'effects'
}

/** The player's gain for a bus: 0 when sound is off, else its group's level as a share of the full level. */
export function busGain(settings: SoundSettings, bus: string | undefined): number {
  if (!settings.on) return 0
  return settings.levels[groupOfBus(bus)] / SOUND_LEVELS
}

/** The player's gain for other players' voices (#662): their own level under the game's sound switch. */
export function voiceGain({ on, levels }: SoundSettings): number {
  return on ? levels.voice / SOUND_LEVELS : 0
}

/** A level clamped to whole steps from 0 to `SOUND_LEVELS`. */
export function clampLevel(level: number): number {
  return Math.min(SOUND_LEVELS, Math.max(0, Math.round(level)))
}

/** The settings with one group's level changed. */
export function withLevel(settings: SoundSettings, group: SoundGroup, level: number): SoundSettings {
  return { ...settings, levels: { ...settings.levels, [group]: clampLevel(level) } }
}

/** Settings saved as JSON, read back safely: anything missing or broken falls back to the defaults. */
export function readSoundSettings(saved: string | null): SoundSettings {
  if (!saved) return DEFAULT_SOUND_SETTINGS
  try {
    const data = JSON.parse(saved) as Partial<SoundSettings>
    const levels = { ...DEFAULT_SOUND_SETTINGS.levels }
    for (const group of Object.keys(levels) as SoundGroup[]) {
      const level = data.levels?.[group]
      if (typeof level === 'number') levels[group] = clampLevel(level)
    }
    const { on = DEFAULT_SOUND_SETTINGS.on, voiceOn = DEFAULT_SOUND_SETTINGS.voiceOn } = data
    return { on: on !== false, voiceOn: voiceOn !== false, levels }
  } catch {
    return DEFAULT_SOUND_SETTINGS
  }
}
