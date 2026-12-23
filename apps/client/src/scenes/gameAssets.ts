import { MAP_ID, BARN_FILES, COOP_FILES, ESTUFA_FILES, INTERIOR_MAP, FARM_MAP_FILES, MINE_MAP_FILES } from '@ff2/shared'
import Phaser from 'phaser'
import {
  ATELIER_PACK_JSON_KEY,
  ATELIER_PACK_URL,
  ATELIER_PATH,
  farmMapKey,
  farmMapUrl,
  mineMapKey,
  TRAIL_TILESETS,
  mineMapUrl,
  VILLAGE_MAP_KEY,
  VILLAGE_MAP_URL,
  FOOT_SHADOW_KEY,
  MAPS_PATH,
} from '../constants/assets'
import { AUDIO_MANIFEST_KEY, AUDIO_MANIFEST_URL, AUDIO_PATH } from '../constants/audio'
import {
  BIOME_SCENE,
  ENTRY_SCENE,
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
import { createLockBadgeTexture } from '../interaction/lockBadgeTexture'

/**
 * Entry-screen textures that are never drawn once the player enters the farm (backdrops, biome cards, entry-only
 * panels/buttons). The sunrise and sign remain for connection recovery. Keeps `button`, `dialogBox`, `loadingBarFrame` and `loadingBarStraw`, which are reused in-game.
 */
const ENTRY_ONLY_SCENE_IDS: readonly string[] = [
  ENTRY_SCENE.logo,
  ENTRY_SCENE.titleBackdrop,
  ENTRY_SCENE.abandonedFarm,
  ENTRY_SCENE.wideButton,
  ENTRY_SCENE.paperButton,
  ENTRY_SCENE.smallButton,
  ENTRY_SCENE.roundButton,
  ENTRY_SCENE.banner,
  ENTRY_SCENE.optionsPanel,
  ENTRY_SCENE.shortPanel,
  ENTRY_SCENE.deed,
  ENTRY_SCENE.textField,
  ENTRY_SCENE.biomeCardFrame,
  ENTRY_SCENE.biomeNote,
  ...Object.values(BIOME_SCENE),
]

/** The title scene needs both catalogues before it can choose what to cache. */
export function queueGameManifests(load: Phaser.Loader.LoaderPlugin): void {
  load.setPath(AUDIO_PATH)
  load.json(AUDIO_MANIFEST_KEY, AUDIO_MANIFEST_URL)
  load.setPath(ATELIER_PATH)
  load.json(ATELIER_PACK_JSON_KEY, ATELIER_PACK_URL)
}

/** Only queue the large atlases and maps once the service worker can serve them from the download. */
export function queueGameAssets(load: Phaser.Loader.LoaderPlugin, data: AssetPack): void {
  load.setPath(MAPS_PATH)
  for (const file of [
    ...FARM_MAP_FILES,
    INTERIOR_MAP.house,
    ...Object.values(COOP_FILES),
    ...Object.values(BARN_FILES),
    ...Object.values(ESTUFA_FILES),
  ])
    load.tilemapTiledJSON(farmMapKey(file), farmMapUrl(file))
  load.tilemapTiledJSON(VILLAGE_MAP_KEY, VILLAGE_MAP_URL)
  load.tilemapTiledJSON(MAP_ID.morro, MAP_ID.morro + '.tmj')
  load.tilemapTiledJSON(MAP_ID.river, MAP_ID.river + '.tmj')
  for (const file of MINE_MAP_FILES) load.tilemapTiledJSON(mineMapKey(file), mineMapUrl(file))
  for (const tileset of Object.values(TRAIL_TILESETS)) load.json(tileset.key, tileset.url)
  // Character sheets are loaded per look worn.
  const { pack, sheets } = splitCharacterSheets(useLitPieces(data))
  CharacterSheets.install(load.scene.game, new CharacterSheets(sheets, ATELIER_PATH))
  load.setPath(ATELIER_PATH)
  load.addPack(pack)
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
  createLockBadgeTexture(scene)
}

/**
 * Releases the entry-screen textures (title backdrop, abandoned farm, biome cards, entry-only widgets and live
 * backdrop layers) once the player enters the farm, where none of them are drawn.
 */
export function releaseEntryArt(scene: Phaser.Scene): void {
  for (const sceneId of ENTRY_ONLY_SCENE_IDS) {
    if (scene.textures.exists(sceneId)) scene.textures.remove(sceneId)
  }
  for (const sceneId of LIVE_BACKDROP_SCENES) {
    const infoKey = liveSceneInfoKey(sceneId)
    const info = scene.cache.json.get(infoKey) as LiveSceneInfo | undefined
    if (!info) continue
    for (const layer of info.backgroundLayers) {
      if (scene.textures.exists(layer.file)) scene.textures.remove(layer.file)
    }
    for (const sprite of info.sprites) {
      if (!sprite.file.startsWith(PIECES_FILE_PREFIX) && scene.textures.exists(sprite.file)) {
        scene.textures.remove(sprite.file)
      }
      if (sprite.shadow && scene.textures.exists(sprite.shadow)) scene.textures.remove(sprite.shadow)
    }
    scene.cache.json.remove(infoKey)
  }
}
