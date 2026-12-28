import Phaser from 'phaser'
import {
  AREA_MUSIC,
  AUDIO_BUS_VOLUME,
  AUDIO_DETUNE_CENTS,
  AUDIO_FADE_MS,
  AUDIO_MANIFEST_KEY,
  AUDIO_PATH,
  JINGLE_DUCK,
} from '../constants/audio'
import { SoundPrefs } from '../state/SoundPrefs'
import { busGain } from './soundSettings'
import { SoundStreak } from './soundStreak'
import { audioSource, pickSound, soundsFor, type SoundManifest } from './soundManifest'

const CENTS_PER_SEMITONE = 100

/** A loop whose level the caller drives (the weather's rain and wind): 0..1 of its bus volume. */
export interface LevelLoop {
  setLevel(share: number): void
  stop(): void
}

/**
 * How far each loop is through its fade (0 silent, 1 at its volume). Kept for the whole game, so a music carried into
 * the next scene finishes its fade there, and a change in the menu keeps every fade where it is.
 */
const fades = new WeakMap<Phaser.Sound.BaseSound, number>()
/** One decoded area song costs ~26 MB. Keep only the most recent one, including across mine floors. */
const lastAreaSong = new WeakMap<Phaser.Game, string>()

/**
 * Plays the exported sounds: one-shots with a random variant and a small random pitch, and one music and one
 * ambience loop at a time (crossfaded). Files load in the background after the scene starts, so they never hold up
 * the game; a sound asked for before its file arrived is skipped.
 */
export class GameAudio {
  private readonly manifest: SoundManifest | undefined
  private music: Phaser.Sound.BaseSound | undefined
  private ambience: Phaser.Sound.BaseSound | undefined
  private readonly transitions = new WeakMap<Phaser.Sound.BaseSound, Phaser.Tweens.Tween>()
  /** Loops fading out: a scene that ends mid-fade drops its tween, so `stopAll` destroys these too. */
  private readonly fadingOut = new Set<Phaser.Sound.BaseSound>()
  /** Loops a caller drives by level (LevelLoop): `stopAll` ends them with the scene. */
  private readonly levelLoops = new Set<Phaser.Sound.BaseSound>()
  /** The share of its volume the place's ambience keeps (it ducks under heavy rain). */
  private ambienceShare = 1
  /** The share of its volume the music keeps (it dips while someone near speaks, #663). */
  private musicShare = 1
  /** The share of its volume every music keeps while a jingle plays over it (playJingle). */
  private jingleShare = 1
  private jingleDip: Phaser.Tweens.Tween | undefined
  private wantedMusic: string | undefined
  private wantedAmbience: string | undefined
  private readonly streak = new SoundStreak()
  private readonly prefs: SoundPrefs

  constructor(private readonly scene: Phaser.Scene) {
    this.manifest = scene.cache.json.get(AUDIO_MANIFEST_KEY) as SoundManifest | undefined
    this.prefs = SoundPrefs.of(scene.game)
    const stop = this.prefs.watch(() => this.applyVolumes())
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, stop)
  }

  /** Queues the files of these ids that are not loaded yet and starts loading them; `onLoaded` runs once they are in. */
  load(ids: readonly string[], onLoaded?: () => void): void {
    if (!this.manifest) return
    const load = this.scene.load
    load.setPath(AUDIO_PATH)
    let queued = 0
    for (const key of soundsFor(this.manifest, ids)) {
      if (this.scene.cache.audio.exists(key)) continue
      const source = audioSource(this.manifest, key)
      if (!source) continue
      load.audio(key, source)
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
  /** `gain` scales the bus volume (a softer refusal, #405). */
  play(id: string, semitones?: number, gain = 1): void {
    const key = this.manifest && pickSound(this.manifest, id)
    if (!key || !this.scene.cache.audio.exists(key)) return
    const detune =
      semitones === undefined ? (Math.random() * 2 - 1) * AUDIO_DETUNE_CENTS : semitones * CENTS_PER_SEMITONE
    this.scene.sound.play(key, { volume: this.busVolume(key) * gain, detune })
  }

  /** Plays a jingle over the music, which dips under it and comes back as it ends. Muted effects leave the music alone. */
  playJingle(id: string): void {
    const key = this.manifest && pickSound(this.manifest, id)
    if (!key || !this.scene.cache.audio.exists(key)) return
    const volume = this.busVolume(key)
    if (volume === 0) return
    const jingle = this.scene.sound.add(key, { volume })
    const rise = () => this.dipMusic(1, JINGLE_DUCK.upMs)
    jingle.once(Phaser.Sound.Events.COMPLETE, rise)
    jingle.once(Phaser.Sound.Events.COMPLETE, () => jingle.destroy())
    // A scene that ends first leaves the music to the next one, which brings it back itself (playAcrossScenes).
    this.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => jingle.off(Phaser.Sound.Events.COMPLETE, rise))
    jingle.play()
    this.dipMusic(JINGLE_DUCK.share, JINGLE_DUCK.downMs)
  }

  private dipMusic(share: number, ms: number): void {
    this.jingleDip?.stop()
    const dip = { share: this.jingleShare }
    this.jingleDip = this.scene.tweens.add({
      targets: dip,
      share,
      duration: ms,
      onUpdate: () => {
        this.jingleShare = dip.share
        this.applyVolumes()
      },
    })
  }

  /** Plays a sound once from `fromS` seconds in, swelling up to its volume over `swellMs` (far thunder). */
  playSwelling(id: string, semitones: number, gain: number, fromS: number, swellMs: number): void {
    const key = this.manifest && pickSound(this.manifest, id)
    if (!key || !this.scene.cache.audio.exists(key)) return
    const sound = this.scene.sound.add(key, { volume: 0, detune: semitones * CENTS_PER_SEMITONE })
    const swell = this.scene.tweens.add({ targets: sound, volume: this.busVolume(key) * gain, duration: swellMs })
    sound.once(Phaser.Sound.Events.COMPLETE, () => {
      // A game whose clock stood still hears the end first, and a gone sound has no volume left to swell.
      swell.stop()
      sound.destroy()
    })
    sound.play({ seek: fromS })
  }

  /**
   * A sound looped for as long as something lasts (a theft's bar, #191), at its bus volume. Returns how to stop it; a
   * sound whose file has not arrived plays nothing.
   */
  loop(id: string): () => void {
    const key = this.manifest && pickSound(this.manifest, id)
    if (!key || !this.scene.cache.audio.exists(key)) return () => undefined
    const sound = this.scene.sound.add(key, { loop: true, volume: this.busVolume(key) })
    sound.play()
    return () => sound.destroy()
  }

  /**
   * A loop at a level the caller sets (0..1 of its bus volume, starting silent), for sounds mixed by a state (the
   * weather). Undefined while its file has not arrived: ask again later.
   */
  levelLoop(id: string): LevelLoop | undefined {
    const key = this.manifest && pickSound(this.manifest, id)
    if (!key || !this.scene.cache.audio.exists(key)) return undefined
    const sound = this.scene.sound.add(key, { loop: true, volume: 0 })
    fades.set(sound, 0)
    this.levelLoops.add(sound)
    sound.play()
    return {
      setLevel: (share) => {
        fades.set(sound, share)
        this.setLoopVolume(sound)
      },
      stop: () => {
        this.levelLoops.delete(sound)
        sound.destroy()
      },
    }
  }

  /** The place's ambience plays at this share of its volume (heavy rain covers it). */
  duckAmbience(share: number): void {
    if (share === this.ambienceShare) return
    this.ambienceShare = share
    if (this.ambience) this.setLoopVolume(this.ambience)
  }

  /** The share of its volume the place's ambience keeps now, for loops of the place that play beside it. */
  get ambienceKept(): number {
    return this.ambienceShare
  }

  /** The music plays at this share of its volume (someone near speaks). */
  duckMusic(share: number): void {
    if (share === this.musicShare) return
    this.musicShare = share
    if (this.music) this.setLoopVolume(this.music)
  }

  /** Plays a sound of a row of actions: one step higher each time it comes back soon (SoundStreak). */
  playInRow(id: string): void {
    this.play(id, this.streak.next(id, this.scene.time.now))
  }

  /** The music loop to play (another one fades out). */
  playMusic(id: string): void {
    if (this.wantedMusic === id) return
    this.wantedMusic = id
    if (AREA_MUSIC.has(id)) {
      const { game, cache } = this.scene
      const previous = lastAreaSong.get(game)
      // An outgoing WebAudioSound holds its own buffer until its crossfade ends.
      if (previous && previous !== id) cache.audio.remove(previous)
      lastAreaSong.set(game, id)
      if (!cache.audio.exists(id)) {
        // If dusk came during the download only the latest request may play or stay decoded.
        this.load([id], () => {
          if (lastAreaSong.get(game) !== id) cache.audio.remove(id)
        })
        return
      }
    }
    this.startLoops()
  }

  playAmbience(id: string): void {
    if (this.wantedAmbience === id) return
    this.wantedAmbience = id
    this.startLoops()
  }

  /**
   * A music that outlives the scene (the theme and the farm's music over the entry screens): it lives on the game's
   * sound manager, starts once, and plays on into the next scene that asks for it, which also finishes a fade a scene
   * change cut short. `share` is how much of its volume it plays at.
   */
  playAcrossScenes(id: string, share = 1): void {
    this.load([id], () => {
      if (!this.scene.sys.isActive() || !this.scene.cache.audio.exists(id)) return
      let music = this.scene.sound.get(id)
      if (!music) {
        music = this.scene.sound.add(id, { loop: true, volume: 0 })
        fades.set(music, 0)
      }
      if (!music.isPlaying) music.play()
      this.fadeTo(music, share)
    })
  }

  /**
   * This scene's own music starts from the one of `ids` that `playAcrossScenes` left playing, if any: it rises to its
   * whole volume without starting over, and gives way like any other when `playMusic` asks for another.
   */
  takeOverMusic(ids: readonly string[]): void {
    const carried = ids.map((id) => this.scene.sound.get(id)).find((music) => music?.isPlaying)
    if (!carried) return
    this.music = carried
    this.fadeTo(carried, 1)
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
    for (const fading of this.fadingOut) fading.destroy()
    this.fadingOut.clear()
    for (const loop of this.levelLoops) loop.destroy()
    this.levelLoops.clear()
    this.music?.destroy()
    this.ambience?.destroy()
    this.music = this.ambience = undefined
    this.wantedMusic = this.wantedAmbience = undefined
  }

  private startLoops(): void {
    this.music = this.swapLoop(this.music, this.wantedMusic)
    this.ambience = this.swapLoop(this.ambience, this.wantedAmbience)
  }

  private swapLoop(current: Phaser.Sound.BaseSound | undefined, wanted: string | undefined) {
    if (!wanted || current?.key === wanted || !this.scene.cache.audio.exists(wanted)) return current
    if (current) {
      this.fadingOut.add(current)
      this.fadeTo(current, 0, () => {
        this.fadingOut.delete(current)
        current.destroy()
      })
    }
    // Turning straight back through a door reverses the outgoing fade, without starting a second copy.
    for (const previous of this.fadingOut) {
      if (previous.key !== wanted) continue
      this.fadingOut.delete(previous)
      this.fadeTo(previous, 1)
      return previous
    }
    const next = this.scene.sound.add(wanted, { loop: true, volume: 0 })
    fades.set(next, 0)
    next.play()
    this.fadeTo(next, 1)
    return next
  }

  /** Fades a loop to `share` of its volume; the volume is read at every step, so the menu's sliders reach it. */
  private fadeTo(sound: Phaser.Sound.BaseSound, share: number, then?: () => void): void {
    const fade = { share: fades.get(sound) ?? 1 }
    this.transitions.get(sound)?.stop()
    const tween = this.scene.tweens.add({
      targets: fade,
      share,
      duration: AUDIO_FADE_MS,
      onUpdate: () => {
        fades.set(sound, fade.share)
        this.setLoopVolume(sound)
      },
      onComplete: () => {
        this.transitions.delete(sound)
        then?.()
      },
    })
    this.transitions.set(sound, tween)
  }

  /** The player changed the sound settings, or a jingle dips the music: every loop playing takes its new volume. */
  private applyVolumes(): void {
    for (const sound of this.scene.sound.getAllPlaying()) {
      if ((sound as Phaser.Sound.WebAudioSound).loop) this.setLoopVolume(sound)
    }
  }

  private setLoopVolume(sound: Phaser.Sound.BaseSound): void {
    const duck = sound === this.ambience ? this.ambienceShare : sound === this.music ? this.musicShare : 1
    const underJingle = this.manifest?.sounds[sound.key]?.bus === 'music' ? this.jingleShare : 1
    ;(sound as Phaser.Sound.WebAudioSound).setVolume(
      (fades.get(sound) ?? 1) * duck * underJingle * this.busVolume(sound.key),
    )
  }

  /** The volume a sound plays at: its bus's level in the mix (AUDIO_BUS_VOLUME) times the player's setting for it. */
  busVolume(key: string): number {
    const bus = this.manifest?.sounds[key]?.bus
    return (AUDIO_BUS_VOLUME[bus ?? ''] ?? 1) * busGain(this.prefs.settings, bus)
  }
}
