import type Phaser from 'phaser'
import type { SheetUrls } from './characterPack'
import { paint, readNumbers, type PaintedAtlas } from './characterPalette'

/** Phaser.Loader.Events.COMPLETE string value (kept local so unit tests run without a browser DOM). */
const LOADER_COMPLETE = 'complete'
/** Phaser.Scenes.Events.SHUTDOWN string value (same reason). */
const SCENE_SHUTDOWN = 'shutdown'

/** The keys of the looks (colours and skins) painted from one picture. */
type PictureLooks = [string, ...string[]]

/**
 * Registry of character layer sheets (by key) loaded on demand.
 *
 * Uses reference counting (`inUse`) and in-flight deduplication (`inFlight`) so concurrent loads of overlapping
 * layers (e.g. player + remote visitors sharing `corpo` or `botas`) neither double-queue files nor drop a shared
 * texture while another bake is still waiting on it.
 */
export class CharacterSheets {
  private static readonly REGISTRY_KEY = 'character-sheets'
  private readonly inUse = new Map<string, number>()
  private readonly inFlight = new Map<string, Promise<void>>()

  constructor(
    private readonly sheets: ReadonlyMap<string, SheetUrls>,
    private readonly basePath: string,
  ) {}

  static install(game: Phaser.Game, sheets: CharacterSheets): void {
    game.registry.set(CharacterSheets.REGISTRY_KEY, sheets)
  }

  static of(scene: Phaser.Scene): CharacterSheets {
    const sheets = scene.registry.get(CharacterSheets.REGISTRY_KEY) as CharacterSheets | undefined
    if (!sheets) throw new Error('character sheets are not known yet: load the atelier pack first')
    return sheets
  }

  /**
   * Acquires all `keys`, loading any that are not yet in `scene.textures`. Returns an idempotent `release` callback
   * that decrements ref counts and removes each texture + atlas JSON once no caller holds it.
   */
  async acquire(scene: Phaser.Scene, keys: readonly string[]): Promise<() => void> {
    const unique = [...new Set(keys)]
    for (const key of unique) this.inUse.set(key, (this.inUse.get(key) ?? 0) + 1)

    let released = false
    const release = () => {
      if (released) return
      released = true
      this.releaseKeys(scene, unique)
    }

    try {
      const waitFor: Promise<void>[] = []
      const toQueue: string[] = []
      for (const key of unique) {
        const pending = this.inFlight.get(key)
        if (pending) waitFor.push(pending)
        else if (!scene.textures.exists(key)) toQueue.push(key)
      }

      if (toQueue.length > 0) {
        const batch = this.loadBatch(scene, toQueue)
        for (const key of toQueue) this.inFlight.set(key, batch)
        waitFor.push(
          batch.finally(() => {
            for (const key of toQueue) {
              if (this.inFlight.get(key) === batch) this.inFlight.delete(key)
            }
          }),
        )
      }

      // Never release another batch's keys while it is still decoding a layer.
      const failed = (await Promise.allSettled(waitFor)).find((result) => result.status === 'rejected')
      if (failed) throw failed.reason
      return release
    } catch (error) {
      release()
      throw error
    }
  }

  private loadBatch(scene: Phaser.Scene, keys: readonly string[]): Promise<void> {
    for (const key of keys) {
      if (!this.sheets.has(key)) return Promise.reject(new Error(`no character sheet "${key}": run pnpm art:export`))
    }
    return new Promise((resolve, reject) => {
      const loader = scene.load
      const previousPath = loader.path
      const painted = this.byPicture(keys)
      loader.setPath(this.basePath)
      for (const key of keys) {
        const { textureURL, atlasURL, palette } = this.sheets.get(key)!
        if (palette === undefined) loader.aseprite(key, textureURL, atlasURL)
      }
      for (const [first] of painted) {
        const { textureURL, atlasURL } = this.sheets.get(first)!
        loader.binary(first, textureURL)
        loader.json(first, atlasURL)
      }
      loader.setPath(previousPath)
      let cancelled = false
      const onComplete = async () => {
        try {
          // One scratch canvas at a time, even when a look wears many items.
          for (const looks of painted) {
            const { sheet, numbers } = await this.takePicture(scene, looks[0])
            if (cancelled) return
            this.addPainted(scene, looks, sheet, numbers)
          }
          const missing = keys.filter((key) => !scene.textures.exists(key))
          if (missing.length) throw new Error(`could not load ${missing.join(', ')}`)
          resolve()
        } catch (error) {
          reject(error)
        } finally {
          if (!cancelled) scene.events.off(SCENE_SHUTDOWN, onShutdown)
        }
      }
      // A scene that shuts down mid-load drops its loader's listeners: without this the load never settles, and every
      // later bake in the game waits behind it (the friends sheet's portraits when Visitar leaves the farm, #168).
      const onShutdown = () => {
        cancelled = true
        loader.off(LOADER_COMPLETE, onComplete)
        reject(new Error(`scene left while loading ${keys.join(', ')}`))
      }
      loader.once(LOADER_COMPLETE, onComplete)
      scene.events.once(SCENE_SHUTDOWN, onShutdown)
      if (!loader.isLoading()) loader.start()
    })
  }

  /** The painted sheets among `keys`, those of one picture together: it is loaded once, under the first one's key. */
  private byPicture(keys: readonly string[]): PictureLooks[] {
    const pictures = new Map<string, PictureLooks>()
    for (const key of keys) {
      const { textureURL, palette } = this.sheets.get(key)!
      if (palette === undefined) continue
      const looks = pictures.get(textureURL)
      if (looks) looks.push(key)
      else pictures.set(textureURL, [key])
    }
    return [...pictures.values()]
  }

  private async takePicture(scene: Phaser.Scene, key: string): Promise<{ sheet: PaintedAtlas; numbers: Uint8Array }> {
    const sheet = scene.cache.json.get(key) as PaintedAtlas | undefined
    const picture = scene.cache.binary.get(key) as ArrayBuffer | undefined
    if (!sheet || !picture) throw new Error(`could not load ${key}`)
    scene.cache.binary.remove(key)
    return { sheet, numbers: await readNumbers(picture, sheet.meta.size) }
  }

  /** Paints each look of one picture: only the final colours become Phaser textures. */
  private addPainted(scene: Phaser.Scene, looks: PictureLooks, sheet: PaintedAtlas, numbers: Uint8Array): void {
    const { w, h } = sheet.meta.size
    for (const [n, key] of looks.entries()) {
      // The last look takes the numbers themselves: a picture with one look is never copied.
      const pixels = n < looks.length - 1 ? numbers.slice() : numbers
      const palette = sheet.palettes?.[this.sheets.get(key)!.palette!]
      if (!palette) throw new Error(`no palette for ${key}`)
      paint(pixels, palette)
      const texture = scene.textures.create(key, pixels, w, h)
      if (!texture || !scene.textures.addAtlas(key, texture, sheet)) throw new Error(`could not add ${key}`)
      if (!scene.cache.json.exists(key)) scene.cache.json.add(key, sheet)
    }
  }

  private releaseKeys(scene: Phaser.Scene, keys: readonly string[]): void {
    for (const key of keys) {
      const next = (this.inUse.get(key) ?? 0) - 1
      if (next > 0) {
        this.inUse.set(key, next)
        continue
      }
      this.inUse.delete(key)
      if (this.sheets.get(key)?.palette !== undefined && scene.cache.binary.exists(key)) scene.cache.binary.remove(key)
      if (scene.textures.exists(key)) scene.textures.remove(key)
      if (scene.cache.json.exists(key)) scene.cache.json.remove(key)
    }
  }
}
