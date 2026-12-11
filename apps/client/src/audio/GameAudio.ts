import Phaser from 'phaser'
import { AUDIO_BUS_VOLUME, AUDIO_DETUNE_CENTS, AUDIO_FADE_MS, AUDIO_MANIFEST_KEY, AUDIO_PATH } from '../constants/audio'
import { SoundStreak } from './soundStreak'
import { pickSound, soundsFor, type SoundManifest } from './soundManifest'

const CENTS_PER_SEMITONE = 100

/**
 * Plays the exported sounds: one-shots with a random variant and a small random pitch, and one music and one
 * ambience loop at a time (crossfaded). Files load in the background after the scene starts, so they never hold up
 * the game; a sound asked for before its file arrived is skipped.
 */
export class GameAudio {
  private readonly manifest: SoundManifest | undefined
  private music: Phaser.Sound.BaseSound | undefined
  private ambience: Phaser.Sound.BaseSound | undefined
  private wantedMusic: string | undefined
  private wantedAmbience: string | undefined
  private readonly streak = new SoundStreak()

  constructor(private readonly scene: Phaser.Scene) {
    this.manifest = scene.cache.json.get(AUDIO_MANIFEST_KEY) as SoundManifest | undefined
  }

  /** Queues the files of these ids that are not loaded yet and starts loading them; `onLoaded` runs once they are in. */
  load(ids: readonly string[], onLoaded?: () => void): void {
    if (!this.manifest) return
    const load = this.scene.load
    load.setPath(AUDIO_PATH)
    let queued = 0
    for (const key of soundsFor(this.manifest, ids)) {
      if (this.scene.cache.audio.exists(key)) continue
      load.audio(key, this.manifest.sounds[key]!.urls)
      queued++
    }
    if (queued === 0) {
      onLoaded?.()
      return
    }
    load.once(Phaser.Loader.Events.COMPLETE, () => {
      this.startLoops()
      onLoaded?.()
    })
    load.start()
  }

/**
   * Plays a one-shot: a random variant at a small random pitch, or at `semitones` exactly when given (a rising
   * row of actions, the stars' ticks).
   */
  play(id: string, semitones?: number): void {
    const key = this.manifest && pickSound(this.manifest, id)
    if (!key || !this.scene.cache.audio.exists(key)) return
    const detune =
      semitones === undefined ? (Math.random() * 2 - 1) * AUDIO_DETUNE_CENTS : semitones * CENTS_PER_SEMITONE
    this.scene.sound.play(key, { volume: this.busVolume(key), detune })
  }

  /** Plays a sound of a row of actions: one step higher each time it comes back soon (SoundStreak). */
  playInRow(id: string): void {
    this.play(id, this.streak.next(id, this.scene.time.now))
  }

  /** The music loop to play (another one fades out). */
  playMusic(id: string): void {
    if (this.wantedMusic === id) return
    this.wantedMusic = id
    this.startLoops()
  }

  playAmbience(id: string): void {
    if (this.wantedAmbience === id) return
    this.wantedAmbience = id
    this.startLoops()
  }

  /**
   * A music that outlives the scene (the title theme over the entry screens): it lives on the game's sound manager,
   * starts once, and plays on into the next scene that asks for it, which also finishes a fade a scene change cut short.
   */
  playAcrossScenes(id: string): void {
    this.load([id], () => {
      if (!this.scene.sys.isActive()) return
      const music = this.scene.sound.get(id) ?? this.scene.sound.add(id, { loop: true, volume: 0 })
      if (!music.isPlaying) music.play()
      this.fadeTo(music, this.busVolume(id))
    })
  }

  /** The music of `playAcrossScenes` fades out and goes (at once if this scene ends first, never left half loud). */
  stopAcrossScenes(id: string): void {
    const music = this.scene.sound.get(id)
    if (!music) return
    let gone = false
    const destroy = () => {
      if (gone) return
      gone = true
      music.destroy()
    }
    this.fadeTo(music, 0, destroy)
    this.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, destroy)
  }

  stopAll(): void {
    this.music?.destroy()
    this.ambience?.destroy()
    this.music = this.ambience = undefined
  }

  private startLoops(): void {
    this.music = this.swapLoop(this.music, this.wantedMusic)
    this.ambience = this.swapLoop(this.ambience, this.wantedAmbience)
  }

  private swapLoop(current: Phaser.Sound.BaseSound | undefined, wanted: string | undefined) {
    if (!wanted || current?.key === wanted || !this.scene.cache.audio.exists(wanted)) return current
    if (current) this.fadeTo(current, 0, () => current.destroy())
    const next = this.scene.sound.add(wanted, { loop: true, volume: 0 })
    next.play()
    this.fadeTo(next, this.busVolume(wanted))
    return next
  }

  private fadeTo(sound: Phaser.Sound.BaseSound, volume: number, then?: () => void): void {
    this.scene.tweens.add({ targets: sound, volume, duration: AUDIO_FADE_MS, onComplete: then })
  }

  /** The volume a sound plays at: its bus's (AUDIO_BUS_VOLUME). */
  busVolume(key: string): number {
    return AUDIO_BUS_VOLUME[this.manifest?.sounds[key]?.bus ?? ''] ?? 1
  }
}
