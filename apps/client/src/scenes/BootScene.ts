import Phaser from 'phaser'
import {
  ATELIER_PACK_KEY,
  ATELIER_PACK_URL,
  ATELIER_PATH,
  FARM_MAP_KEY,
  FARM_MAP_URL,
  MAPS_PATH,
} from '../constants/assets'
import { SCENE_KEY } from '../constants/scenes'
import { LABEL_FONT_INFO_KEY, LABEL_FONT_INFO_URL, LABEL_FONT_KEY, LABEL_FONT_URL } from '../constants/ui'
import { registerAtelierFont } from '../ui/atelierFont'
import { createPlaceholderTextures } from '../entities/placeholderTextures'
import { createPaperBubbleTextures } from '../interaction/paperBubbleTexture'

/** Loads the atelier pack, its label font and the first map, makes placeholder textures, then starts the farm. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENE_KEY.boot)
  }

  preload(): void {
    this.load.setPath(MAPS_PATH)
    this.load.tilemapTiledJSON(FARM_MAP_KEY, FARM_MAP_URL)
    // Last: the pack's own files are queued once it loads, relative to the loader path at that time.
    this.load.setPath(ATELIER_PATH)
    this.load.image(LABEL_FONT_KEY, LABEL_FONT_URL)
    this.load.json(LABEL_FONT_INFO_KEY, LABEL_FONT_INFO_URL)
    this.load.pack(ATELIER_PACK_KEY, ATELIER_PACK_URL)
  }

  create(): void {
    createPlaceholderTextures(this)
    createPaperBubbleTextures(this)
    registerAtelierFont(this, LABEL_FONT_KEY, LABEL_FONT_INFO_KEY)
    this.scene.start(SCENE_KEY.farm)
  }
}
