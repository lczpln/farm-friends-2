import type Phaser from 'phaser'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CharacterSheets } from './characterSheets'

function makeFakeScene() {
  const textures = new Set<string>()
  const jsonCache = new Set<string>()
  const binaries = new Set<string>()
  const queuedBinaries: string[] = []
  const binarySpy = vi.fn((key: string) => queuedBinaries.push(key))
  const upload = vi.fn(() => ({}))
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
      create: upload,
      addAtlas: (key: string) => textures.add(key),
    },
    cache: {
      json: {
        exists: (key: string) => jsonCache.has(key),
        add: (key: string) => jsonCache.add(key),
        remove: (key: string) => jsonCache.delete(key),
        get: (key: string) =>
          jsonCache.has(key) ? { meta: { size: { w: 1, h: 1 } }, palettes: ['AQID/w==', 'BAUG/w=='] } : undefined,
      },
      binary: {
        exists: (key: string) => binaries.has(key),
        remove: (key: string) => binaries.delete(key),
        get: (key: string) => (binaries.has(key) ? new ArrayBuffer(10) : undefined),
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
      binary: binarySpy,
      json: (key: string) => jsonCache.add(key),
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
    for (const key of queuedBinaries.splice(0)) binaries.add(key)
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
    queuedBinaries.splice(0)
    loading = false
    completeListeners = []
    for (const fn of shutdownListeners.splice(0)) fn()
  }

  return {
    scene: scene as unknown as Phaser.Scene,
    textures,
    jsonCache,
    binaries,
    upload,
    finishLoad,
    shutDown,
    asepriteSpy: scene.load.aseprite,
    binarySpy,
  }
}

describe('CharacterSheets', () => {
  const urls = new Map([
    ['personagem_homem__corpo', { textureURL: 'corpo.png', atlasURL: 'corpo.json' }],
    ['personagem_homem__botas', { textureURL: 'botas.png', atlasURL: 'botas.json' }],
    ['personagem_homem__camisa_azul', { textureURL: 'azul.png', atlasURL: 'azul.json' }],
    ['personagem_homem__camisa_verde', { textureURL: 'verde.png', atlasURL: 'verde.json' }],
  ])

  const shirt = { textureURL: 'shirt.webp', atlasURL: 'shirt.json' }
  const painted = new Map([
    ['shirt', { ...shirt, palette: 0 }],
    ['shirt_blue', { ...shirt, palette: 1 }],
  ])
  const decode = vi.fn<() => Promise<void>>()
  function fakeImage() {
    vi.stubGlobal(
      'Image',
      class {
        width = 1
        height = 1
        decode = decode
      },
    )
    vi.stubGlobal('document', {
      createElement: () => ({
        getContext: () => ({
          drawImage() {},
          getImageData: () => ({ data: new Uint8ClampedArray([0, 0, 0, 255]) }),
        }),
      }),
    })
  }
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('closes each temporary bitmap and falls back to the image decoder if WebP bitmaps fail', async () => {
    fakeImage()
    const close = vi.fn()
    const bitmap = vi
      .fn()
      .mockResolvedValueOnce({ width: 1, height: 1, close })
      .mockRejectedValueOnce(new Error('format'))
    vi.stubGlobal('createImageBitmap', bitmap)
    const sheets = new CharacterSheets(painted, 'assets/atelier/')
    const { scene, finishLoad, upload } = makeFakeScene()
    for (let i = 0; i < 2; i++) {
      const pending = sheets.acquire(scene, ['shirt'])
      finishLoad()
      const release = await pending
      release()
    }
    expect(close).toHaveBeenCalledOnce()
    expect(upload).toHaveBeenCalledTimes(2)
  })

  it('only registers the painted pixels, even for overlapping requests while decoding', async () => {
    fakeImage()
    decode.mockResolvedValueOnce(undefined)
    const sheets = new CharacterSheets(painted, 'assets/atelier/')
    const { scene, textures, binaries, jsonCache, finishLoad, asepriteSpy, upload } = makeFakeScene()
    const first = sheets.acquire(scene, ['shirt'])
    finishLoad()
    expect(asepriteSpy).not.toHaveBeenCalled()
    expect(textures.size).toBe(0)
    const second = sheets.acquire(scene, ['shirt'])
    const [release, releaseAgain] = await Promise.all([first, second])
    expect(upload).toHaveBeenCalledExactlyOnceWith('shirt', new Uint8Array([1, 2, 3, 255]), 1, 1)
    expect(binaries.size).toBe(0)
    release()
    expect(textures.has('shirt')).toBe(true)
    releaseAgain()
    expect(textures.size + jsonCache.size).toBe(0)
  })

  it('loads the picture two colours share once and paints each with its own palette', async () => {
    fakeImage()
    decode.mockResolvedValueOnce(undefined)
    const sheets = new CharacterSheets(painted, 'assets/atelier/')
    const { scene, textures, jsonCache, finishLoad, binarySpy, upload } = makeFakeScene()
    const pending = sheets.acquire(scene, ['shirt', 'shirt_blue'])
    finishLoad()
    const release = await pending
    expect(binarySpy).toHaveBeenCalledExactlyOnceWith('shirt', shirt.textureURL)
    expect(upload.mock.calls).toEqual([
      ['shirt', new Uint8Array([1, 2, 3, 255]), 1, 1],
      ['shirt_blue', new Uint8Array([4, 5, 6, 255]), 1, 1],
    ])
    expect([...jsonCache]).toEqual(['shirt', 'shirt_blue'])
    release()
    expect(textures.size + jsonCache.size).toBe(0)
  })

  it('drops partial loads after a decode error or shutdown and permits a clean retry', async () => {
    fakeImage()
    const sheets = new CharacterSheets(painted, 'assets/atelier/')
    const { scene, textures, binaries, jsonCache, finishLoad, shutDown, upload } = makeFakeScene()
    decode.mockRejectedValueOnce(new Error('bad image'))
    const failed = sheets.acquire(scene, ['shirt'])
    finishLoad()
    await expect(failed).rejects.toThrow('bad image')
    expect(textures.size + binaries.size + jsonCache.size).toBe(0)
    let finishDecode!: () => void
    decode.mockReturnValueOnce(new Promise<void>((resolve) => (finishDecode = resolve)))
    const left = sheets.acquire(scene, ['shirt'])
    finishLoad()
    shutDown()
    await expect(left).rejects.toThrow('scene left')
    expect(textures.size + binaries.size + jsonCache.size).toBe(0)
    decode.mockResolvedValueOnce(undefined)
    const again = sheets.acquire(scene, ['shirt'])
    finishLoad()
    finishDecode()
    const release = await again
    expect(upload).toHaveBeenCalledTimes(1)
    release()
    expect(textures.size + binaries.size + jsonCache.size).toBe(0)
  })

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
