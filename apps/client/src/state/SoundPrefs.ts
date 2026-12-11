import type Phaser from 'phaser'
import { readSoundSettings, type SoundSettings } from '../audio/soundSettings'
import { SOUND_SETTINGS_STORAGE_KEY } from '../constants/audio'

const REGISTRY_KEY = 'soundPrefs'

type Listener = (settings: SoundSettings) => void

/**
 * The player's sound settings for the whole game (every scene reads the same ones): the menu under the Nível medal
 * changes them, GameAudio listens and sets the volume of what plays. Sound off also mutes the game's sound manager, so
 * nothing a scene plays slips through. They are kept in this browser only (Lucas 2026-12-11): the one thing the game
 * saves on the device, since it is the device's sound and not the farm.
 */
export class SoundPrefs {
  private current: SoundSettings
  private readonly listeners = new Set<Listener>()

  private constructor(private readonly game: Phaser.Game) {
    this.current = readSoundSettings(storage()?.getItem(SOUND_SETTINGS_STORAGE_KEY) ?? null)
    game.sound.mute = !this.current.on
  }

  /** The game's one instance, made on first use. */
  static of(game: Phaser.Game): SoundPrefs {
    const found = game.registry.get(REGISTRY_KEY) as SoundPrefs | undefined
    if (found) return found
    const prefs = new SoundPrefs(game)
    game.registry.set(REGISTRY_KEY, prefs)
    return prefs
  }

  get settings(): SoundSettings {
    return this.current
  }

  set(next: SoundSettings): void {
    this.current = next
    this.game.sound.mute = !next.on
    storage()?.setItem(SOUND_SETTINGS_STORAGE_KEY, JSON.stringify(next))
    for (const listener of this.listeners) listener(next)
  }

  /** Calls `listener` on every change; returns the way to stop. */
  watch(listener: Listener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }
}

/** The browser's storage, or none where it is blocked (private modes may throw on access). */
function storage(): Storage | undefined {
  try {
    return globalThis.localStorage
  } catch {
    return undefined
  }
}
