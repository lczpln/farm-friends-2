import type Phaser from 'phaser'
import { expect, it, vi } from 'vitest'
import { GameAudio } from './GameAudio'
import { AUDIO_BUS_VOLUME, ENTRY_MUSIC, FARM_MUSIC, JINGLE_DUCK, SOUND } from '../constants/audio'

vi.mock('phaser', () => ({
  default: {
    Loader: { Events: { COMPLETE: 'complete' } },
    Scenes: { Events: { SHUTDOWN: 'shutdown' } },
    Sound: { Events: { COMPLETE: 'complete' } },
  },
}))

it('reverses a fading greenhouse ambience on a quick return and disposes both loops on shutdown', () => {
  const outside = 'amb_campo'
  const add = vi.fn((key: string) => ({ key, play: vi.fn(), destroy: vi.fn() }))
  const pending = new Set<() => void>()
  const scene = {
    cache: { json: { get: () => undefined }, audio: { exists: () => true } },
    game: { registry: new Map(), sound: {} },
    events: { once: vi.fn() },
    sound: { add },
    tweens: {
      add: ({ onComplete }: { onComplete: () => void }) => {
        pending.add(onComplete)
        return { stop: () => pending.delete(onComplete) }
      },
    },
  }
  const audio = new GameAudio(scene as unknown as Phaser.Scene)
  audio.playAmbience(SOUND.greenhouse)
  audio.playAmbience(outside)
  audio.playAmbience(SOUND.greenhouse)
  expect(add.mock.calls.map(([key]) => key)).toEqual([SOUND.greenhouse, outside])
  const inside = add.mock.results[0]!.value
  const yard = add.mock.results[1]!.value
  for (const complete of pending) complete()
  expect(yard.destroy).toHaveBeenCalledOnce()
  expect(inside.destroy).not.toHaveBeenCalled()
  audio.stopAll()
  expect(inside.destroy).toHaveBeenCalledOnce()
  expect(yard.destroy).toHaveBeenCalledOnce()
})

/** A scene whose theme is playing and whose tweens land at once, with every sound it adds. */
function sceneWithTheme() {
  const theme = { key: ENTRY_MUSIC, loop: true, setVolume: vi.fn() }
  const jingle = { play: vi.fn(), destroy: vi.fn(), once: vi.fn() }
  const manifest = { sounds: { [ENTRY_MUSIC]: { bus: 'music' }, [SOUND.biomeLands]: { bus: 'jingle' } }, variants: {} }
  const scene = {
    cache: { json: { get: () => manifest }, audio: { exists: () => true } },
    game: { registry: new Map(), sound: {} },
    events: { once: vi.fn() },
    sound: { add: vi.fn(() => jingle), getAllPlaying: () => [theme] },
    tweens: {
      add: ({ targets, share, onUpdate }: { targets: { share: number }; share: number; onUpdate: () => void }) => {
        targets.share = share
        onUpdate()
        return { stop: vi.fn() }
      },
    },
  }
  return { theme, jingle, scene: scene as unknown as Phaser.Scene }
}

it('dips the music under a jingle and brings it back as the jingle ends', () => {
  const { theme, jingle, scene } = sceneWithTheme()
  const audio = new GameAudio(scene)
  const full = audio.busVolume(ENTRY_MUSIC)
  expect(full).toBeGreaterThan(0)
  audio.playJingle(SOUND.biomeLands)
  expect(jingle.play).toHaveBeenCalledOnce()
  expect(theme.setVolume).toHaveBeenLastCalledWith(full * JINGLE_DUCK.share)
  const [, ended] = jingle.once.mock.calls[0]!
  ended()
  expect(theme.setVolume).toHaveBeenLastCalledWith(full)
})

it('leaves the music alone when the effects are off, as the jingle would not be heard', () => {
  const { theme, jingle, scene } = sceneWithTheme()
  const audio = new GameAudio(scene)
  vi.spyOn(audio, 'busVolume').mockImplementation((key) => (key === ENTRY_MUSIC ? AUDIO_BUS_VOLUME.music! : 0))
  audio.playJingle(SOUND.biomeLands)
  expect(jingle.play).not.toHaveBeenCalled()
  expect(theme.setVolume).not.toHaveBeenCalled()
})

it("raises the creation screens' soft music into the farm without starting it over, then gives way to the night's", () => {
  const { scene } = sceneWithTheme()
  const day = { key: FARM_MUSIC.day, loop: true, isPlaying: true, setVolume: vi.fn(), destroy: vi.fn() }
  const add = vi.fn(() => ({ play: vi.fn(), setVolume: vi.fn() }))
  Object.assign(scene.sound, { add, get: (key: string) => (key === day.key ? day : null) })
  const audio = new GameAudio(scene)
  audio.takeOverMusic(Object.values(FARM_MUSIC))
  audio.playMusic(FARM_MUSIC.day)
  expect(day.setVolume).toHaveBeenLastCalledWith(audio.busVolume(FARM_MUSIC.day))
  expect(add).not.toHaveBeenCalled()
  audio.playMusic(FARM_MUSIC.night)
  expect(day.setVolume).toHaveBeenLastCalledWith(0)
  expect(add).toHaveBeenCalledOnce()
})

it('queues only the current area music, ignores a late day cue and reuses the night loop without touching ambience', () => {
  const sounds = Object.fromEntries(
    ['morro_dia', 'morro_noite', 'mina_entrada'].map((id) => [id, { bus: 'music', urls: [id + '.m4a'] }]),
  )
  const cached = new Set(['amb_morro_cigarras'])
  const complete: Array<() => void> = []
  const load = {
    setPath: vi.fn(),
    audio: vi.fn(),
    start: vi.fn(),
    once: (_event: string, fn: () => void) => complete.push(fn),
  }
  const add = vi.fn((key: string) => ({ key, play: vi.fn(), destroy: vi.fn() }))
  const scene = {
    load,
    cache: {
      json: { get: () => ({ sounds, variants: {} }) },
      audio: { exists: (id: string) => cached.has(id), remove: (id: string) => cached.delete(id) },
    },
    game: { registry: new Map(), sound: {} },
    events: { once: vi.fn() },
    sound: { add },
    tweens: { add: () => ({ stop: vi.fn() }) },
  } as unknown as Phaser.Scene
  const audio = new GameAudio(scene)
  audio.playAmbience('amb_morro_cigarras')
  audio.playMusic('morro_dia')
  audio.playMusic('morro_dia')
  expect(load.audio.mock.calls).toEqual([['morro_dia', 'morro_dia.m4a']])
  audio.playMusic('morro_noite')
  cached.add('morro_dia').add('morro_noite')
  complete.splice(0).forEach((fn) => fn())
  audio.playMusic('morro_noite')
  expect(add.mock.calls.map(([id]) => id)).toEqual(['amb_morro_cigarras', 'morro_noite'])
  expect(cached).toEqual(new Set(['amb_morro_cigarras', 'morro_noite']))
  audio.stopAll()
  expect(add.mock.results.every(({ value }) => value.destroy.mock.calls.length === 1)).toBe(true)
  const next = new GameAudio(scene)
  next.playMusic('morro_noite')
  expect(load.audio).toHaveBeenCalledTimes(2)
  next.playMusic('mina_entrada')
  expect(cached.has('morro_noite')).toBe(false)
  next.stopAll()
  cached.add('mina_entrada')
  complete.splice(0).forEach((fn) => fn())
  expect(add).toHaveBeenCalledTimes(3)
})
