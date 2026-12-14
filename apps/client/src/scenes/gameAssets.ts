import Phaser from 'phaser'
import {
  ATELIER_PACK_JSON_KEY,
  ATELIER_PACK_URL,
  ATELIER_PATH,
  FARM_MAP_KEY,
  FARM_MAP_URL,
  FOOT_SHADOW_KEY,
  MAPS_PATH,
} from '../constants/assets'
import { AUDIO_MANIFEST_KEY, AUDIO_MANIFEST_URL, AUDIO_PATH } from '../constants/audio'
import { ENTRY_SCENE_IDS } from '../constants/entryArt'
import { splitCharacterSheets, type AssetPack } from '../entities/characterPack'
import { CharacterSheets } from '../entities/characterSheets'
import { createPlaceholderTextures } from '../entities/placeholderTextures'
import { createPaperBubbleTextures } from '../interaction/paperBubbleTexture'

/** Queues what the farm needs (the atelier pack and the first map); the title screen shows its progress. */
export function queueGameAssets(load: Phaser.Loader.LoaderPlugin): void {
  load.setPath(AUDIO_PATH)
  load.json(AUDIO_MANIFEST_KEY, AUDIO_MANIFEST_URL)
  load.setPath(MAPS_PATH)
  load.tilemapTiledJSON(FARM_MAP_KEY, FARM_MAP_URL)
  // Last: the pack is read as JSON first so the character sheets can be split out and loaded on demand per worn look
  // (see CharacterSheets); its remaining files are then queued relative to the loader path at that time.
  load.setPath(ATELIER_PATH)
  load.json(ATELIER_PACK_JSON_KEY, ATELIER_PACK_URL)
  load.once(
    `${Phaser.Loader.Events.FILE_KEY_COMPLETE}json-${ATELIER_PACK_JSON_KEY}`,
    (_key: string, _type: string, data: AssetPack) => {
      const { pack, sheets } = splitCharacterSheets(data)
      CharacterSheets.install(load.scene.game, new CharacterSheets(sheets, ATELIER_PATH))
      load.setPath(ATELIER_PATH)
      load.addPack(pack)
    },
  )
}

/** Makes the textures drawn in code, once the game assets are in. Only the first call draws them. */
export function prepareGameAssets(scene: Phaser.Scene): void {
  if (scene.textures.exists(FOOT_SHADOW_KEY)) return
  createPlaceholderTextures(scene)
  createPaperBubbleTextures(scene)
}

/**
 * Releases the entry-screen textures (title backdrop, abandoned farm, biome cards, entry widgets) once the player
 * enters the farm, where none of them are drawn.
 */
export function releaseEntryArt(scene: Phaser.Scene): void {
  for (const sceneId of ENTRY_SCENE_IDS) {
    if (scene.textures.exists(sceneId)) scene.textures.remove(sceneId)
  }
}
