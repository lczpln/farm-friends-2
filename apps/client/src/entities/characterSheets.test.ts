import type Phaser from 'phaser'
import { describe, expect, it, vi } from 'vitest'
import { CharacterSheets } from './characterSheets'

function makeFakeScene() {
  const textures = new Set<string>()
  const jsonCache = new Set<string>()
  let completeListeners: (() => void)[] = []
  let shutdownListeners: (() => void)[] = []
  const queued: string[] = []
  let loading = false

  const scene = {
    events: {
      once(_event: string, fn: () => void) {
        shutdownListeners.push(fn)
      },
      off(_event: string, fn: () => void) {
        shutdownListeners = shutdownListeners.filter((listener) => listener !== fn)
      },
    },
    textures: {
      exists: (key: string) => textures.has(key),
      remove: (key: string) => textures.delete(key),
    },
    cache: {
      json: {
        exists: (key: string) => jsonCache.has(key),
        remove: (key: string) => jsonCache.delete(key),
      },
    },
    load: {
      path: '',
      setPath(p: string) {
        this.path = p
      },
      aseprite: vi.fn((key: string) => {
        queued.push(key)
      }),
      once(_event: string, fn: () => void) {
        completeListeners.push(fn)
      },
      off(_event: string, fn: () => void) {
        completeListeners = completeListeners.filter((listener) => listener !== fn)
      },
      isLoading: () => loading,
      start() {
        loading = true
      },
    },
  }

  function finishLoad() {
    for (const key of queued.splice(0)) {
      textures.add(key)
      jsonCache.add(key)
    }
    loading = false
    for (const fn of completeListeners.splice(0)) fn()
  }

  /** Phaser's loader drops its listeners and queue when its scene shuts down. */
  function shutDown() {
    queued.splice(0)
    loading = false
    completeListeners = []
    for (const fn of shutdownListeners.splice(0)) fn()
  }

  return {
    scene: scene as unknown as Phaser.Scene,
    textures,
    jsonCache,
    finishLoad,
    shutDown,
    asepriteSpy: scene.load.aseprite,
  }
}

describe('CharacterSheets', () => {
  const urls = new Map([
    ['personagem_homem__corpo', { textureURL: 'corpo.png', atlasURL: 'corpo.json' }],
    ['personagem_homem__botas', { textureURL: 'botas.png', atlasURL: 'botas.json' }],
    ['personagem_homem__camisa_azul', { textureURL: 'azul.png', atlasURL: 'azul.json' }],
    ['personagem_homem__camisa_verde', { textureURL: 'verde.png', atlasURL: 'verde.json' }],
  ])

  it('deduplicates concurrent downloads and keeps shared sheets until the last holder releases', async () => {
    const sheets = new CharacterSheets(urls, 'assets/atelier/')
    const { scene, textures, jsonCache, finishLoad, asepriteSpy } = makeFakeScene()

    const first = sheets.acquire(scene, ['personagem_homem__corpo', 'personagem_homem__camisa_azul'])
    const second = sheets.acquire(scene, ['personagem_homem__corpo', 'personagem_homem__camisa_verde'])

    // `corpo` is only queued once even though both callers requested it concurrently.
    expect(asepriteSpy).toHaveBeenCalledTimes(3)

    finishLoad()
    const [releaseFirst, releaseSecond] = await Promise.all([first, second])

    // Releasing the first caller drops `camisa_azul`, but keeps `corpo` because the second caller still holds it.
    releaseFirst()
    expect(textures.has('personagem_homem__camisa_azul')).toBe(false)
    expect(jsonCache.has('personagem_homem__camisa_azul')).toBe(false)
    expect(textures.has('personagem_homem__corpo')).toBe(true)

    // Calling release twice is a no-op and does not underflow the ref count.
    releaseFirst()
    expect(textures.has('personagem_homem__corpo')).toBe(true)

    // Releasing the second caller drops both `corpo` and `camisa_verde`.
    releaseSecond()
    expect(textures.has('personagem_homem__corpo')).toBe(false)
    expect(textures.has('personagem_homem__camisa_verde')).toBe(false)
  })

  it('gives up a load its scene left, so the next one loads the sheet again', async () => {
    const sheets = new CharacterSheets(urls, 'assets/atelier/')
    const { scene, textures, finishLoad, shutDown, asepriteSpy } = makeFakeScene()

    const left = sheets.acquire(scene, ['personagem_homem__corpo'])
    shutDown()
    await expect(left).rejects.toThrow('scene left')

    const again = sheets.acquire(scene, ['personagem_homem__corpo'])
    expect(asepriteSpy).toHaveBeenCalledTimes(2)
    finishLoad()
    await again
    expect(textures.has('personagem_homem__corpo')).toBe(true)
  })
})
