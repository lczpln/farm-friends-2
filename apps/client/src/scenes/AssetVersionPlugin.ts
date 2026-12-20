import Phaser from 'phaser'
import versions from 'virtual:asset-versions'
import { versionedUrl } from './versionedUrl'

/**
 * Puts every file a scene's loader queues (packs, atlases, normal maps, maps, sounds, sheets loaded later) at its
 * versioned url before it is fetched. Installed in every scene by the game config, so no load can skip it.
 */
export class AssetVersionPlugin extends Phaser.Plugins.ScenePlugin {
  override boot(): void {
    // Phaser clears loader listeners at shutdown. The same scene boots once but starts on every visit.
    this.scene?.sys.events.on(Phaser.Scenes.Events.START, () => {
      const loader = this.scene?.load
      loader?.off(Phaser.Loader.Events.ADD, versionFile)
      loader?.on(Phaser.Loader.Events.ADD, versionFile)
    })
  }
}

function versionFile(_key: string, _type: string, _loader: Phaser.Loader.LoaderPlugin, file: Phaser.Loader.File): void {
  if (typeof file.url === 'string') file.url = versionedUrl(file.url, versions)
}
