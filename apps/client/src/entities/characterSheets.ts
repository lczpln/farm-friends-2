import Phaser from 'phaser'
import type { SheetUrls } from './characterPack'

/**
 * The character sheets the game can load, by key, and the loading of a look's sheets on demand. One registry for the
 * game (kept on the game's registry), filled when the atelier pack is read.
 */
export class CharacterSheets {
  private static readonly REGISTRY_KEY = 'character-sheets'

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

  /** Loads the sheets among `keys` the scene's textures do not hold; resolves when all are in. */
  load(scene: Phaser.Scene, keys: readonly string[]): Promise<void> {
    const missing = keys.filter((key) => !scene.textures.exists(key))
    if (missing.length === 0) return Promise.resolve()
    return new Promise((resolve, reject) => {
      const loader = scene.load
      const path = loader.path
      loader.setPath(this.basePath)
      for (const key of missing) {
        const urls = this.sheets.get(key)
        if (!urls) {
          reject(new Error(`no character sheet "${key}": run pnpm art:export`))
          return
        }
        loader.aseprite(key, urls.textureURL, urls.atlasURL)
      }
      loader.setPath(path)
      loader.once(Phaser.Loader.Events.COMPLETE, () => {
        if (missing.every((key) => scene.textures.exists(key))) resolve()
        else reject(new Error(`could not load ${missing.join(', ')}`))
      })
      if (!loader.isLoading()) loader.start()
    })
  }
}
