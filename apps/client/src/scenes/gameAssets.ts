import { FARM_MAP_FILES } from '@ff2/shared'
import Phaser from 'phaser'
import {
  ATELIER_PACK_JSON_KEY,
  ATELIER_PACK_URL,
  ATELIER_PATH,
  farmMapKey,
  farmMapUrl,
  VILLAGE_MAP_KEY,
  VILLAGE_MAP_URL,
  FOOT_SHADOW_KEY,
  MAPS_PATH,
} from '../constants/assets'
import { AUDIO_MANIFEST_KEY, AUDIO_MANIFEST_URL, AUDIO_PATH } from '../constants/audio'
import {
  LIVE_BACKDROP_SCENES,
  PIECES_FILE_PREFIX,
  liveSceneInfoFile,
  liveSceneInfoKey,
  type LiveSceneInfo,
} from '../constants/entryArt'
import { splitCharacterSheets, type AssetPack } from '../entities/characterPack'
import { CharacterSheets } from '../entities/characterSheets'
import { createPlaceholderTextures } from '../entities/placeholderTextures'
import { useLitPieces } from '../world/litPiecesPack'
import { createPaperBubbleTextures } from '../interaction/paperBubbleTexture'

/**
 * Queues what the game needs (the atelier pack and the maps); the title screen shows its progress. `onPackQueued`
 * runs once the pack has queued its files, when the loader's progress starts to mean the whole load.
 */
export function queueGameAssets(load: Phaser.Loader.LoaderPlugin, onPackQueued: () => void): void {
  load.setPath(AUDIO_PATH)
  load.json(AUDIO_MANIFEST_KEY, AUDIO_MANIFEST_URL)
  load.setPath(MAPS_PATH)
  for (const file of FARM_MAP_FILES) load.tilemapTiledJSON(farmMapKey(file), farmMapUrl(file))
  load.tilemapTiledJSON(VILLAGE_MAP_KEY, VILLAGE_MAP_URL)
  // Last: the pack is read as JSON first, so the character sheets can be left out of it (loaded per look worn, see
  // CharacterSheets); its own files are then queued relative to the loader path at that time.
  load.setPath(ATELIER_PATH)
  load.json(ATELIER_PACK_JSON_KEY, ATELIER_PACK_URL)
  load.once(
    `${Phaser.Loader.Events.FILE_KEY_COMPLETE}json-${ATELIER_PACK_JSON_KEY}`,
    (_key: string, _type: string, data: AssetPack) => {
      const { pack, sheets } = splitCharacterSheets(useLitPieces(data))
      CharacterSheets.install(load.scene.game, new CharacterSheets(sheets, ATELIER_PATH))
      load.setPath(ATELIER_PATH)
      load.addPack(pack)
      onPackQueued()
    },
  )
  for (const sceneId of LIVE_BACKDROP_SCENES) queueLiveBackdrop(load, sceneId)
}

/** A live backdrop's info, then the pictures it names outside the pieces atlas (keyed by their file name). */
function queueLiveBackdrop(load: Phaser.Loader.LoaderPlugin, sceneId: string): void {
  const key = liveSceneInfoKey(sceneId)
  load.json(key, liveSceneInfoFile(sceneId))
  load.once(
    `${Phaser.Loader.Events.FILE_KEY_COMPLETE}json-${key}`,
    (_key: string, _type: string, info: LiveSceneInfo) => {
      load.setPath(ATELIER_PATH)
      const files = new Set(info.backgroundLayers.map((layer) => layer.file))
      for (const sprite of info.sprites) {
        if (!sprite.file.startsWith(PIECES_FILE_PREFIX)) files.add(sprite.file)
        if (sprite.shadow) files.add(sprite.shadow)
      }
      for (const file of files) if (!load.textureManager.exists(file)) load.image(file, file)
    },
  )
}

/** Makes the textures drawn in code, once the game assets are in. Only the first call draws them. */
export function prepareGameAssets(scene: Phaser.Scene): void {
  if (scene.textures.exists(FOOT_SHADOW_KEY)) return
  createPlaceholderTextures(scene)
  createPaperBubbleTextures(scene)
}
