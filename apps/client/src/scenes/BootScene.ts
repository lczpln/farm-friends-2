import Phaser from 'phaser'
import { missingStartupFiles } from './gameDownload'
import { ATELIER_PATH } from '../constants/assets'
import {
  BUTTON_FONT_INFO_KEY,
  BUTTON_FONT_KEY,
  COUNT_FONT_INFO_KEY,
  DEED_NAME_FONT_INFO_KEY,
  DEED_NAME_FONT_KEY,
  SIGNATURE_FONT_INFO_KEY,
  SIGNATURE_FONT_KEY,
  NAME_FONT_INFO_KEY,
  NAME_FONT_KEY,
  PLAQUE_FONT_INFO_KEY,
  PLAQUE_FONT_KEY,
  RECEIPT_FONT_INFO_KEY,
  RECEIPT_FONT_KEY,
  COUNT_FONT_KEY,
  HUD_FONT_INFO_KEY,
  HUD_FONT_KEY,
  ICONS_INFO_KEY,
  ICONS_KEY,
  LOADING_HEN,
  STRAW_SPECKS,
} from '../constants/entry'
import {
  ATELIER_FONT,
  SCREEN_SCENE_IDS,
  ICONS_IMAGE_FILE,
  ICONS_INFO_FILE,
  ICON_CELL_PX,
  fontImageFile,
  fontInfoFile,
  sceneFile,
} from '../constants/entryArt'
import { SCENE_KEY } from '../constants/scenes'
import { LABEL_FONT_INFO_KEY, LABEL_FONT_KEY } from '../constants/ui'
import { registerAtelierFont } from '../ui/atelierFont'

/**
 * Loads only what the first screen shows (the entry pictures, the fonts, the icons, the loading hen: small files), then hands over to
 * the title screen, which loads the rest of the game behind its loading bar.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENE_KEY.boot)
  }

  preload(): void {
    this.load.setPath(ATELIER_PATH)
    for (const sceneId of SCREEN_SCENE_IDS) this.load.image(sceneId, sceneFile(sceneId))
    this.load.image(HUD_FONT_KEY, fontImageFile(ATELIER_FONT.hud))
    this.load.json(HUD_FONT_INFO_KEY, fontInfoFile(ATELIER_FONT.hud))
    this.load.image(BUTTON_FONT_KEY, fontImageFile(ATELIER_FONT.button))
    this.load.json(BUTTON_FONT_INFO_KEY, fontInfoFile(ATELIER_FONT.button))
    this.load.image(COUNT_FONT_KEY, fontImageFile(ATELIER_FONT.count))
    this.load.json(COUNT_FONT_INFO_KEY, fontInfoFile(ATELIER_FONT.count))
    this.load.image(NAME_FONT_KEY, fontImageFile(ATELIER_FONT.name))
    this.load.json(NAME_FONT_INFO_KEY, fontInfoFile(ATELIER_FONT.name))
    this.load.image(PLAQUE_FONT_KEY, fontImageFile(ATELIER_FONT.plaque))
    this.load.json(PLAQUE_FONT_INFO_KEY, fontInfoFile(ATELIER_FONT.plaque))
    this.load.image(RECEIPT_FONT_KEY, fontImageFile(ATELIER_FONT.receipt))
    this.load.json(RECEIPT_FONT_INFO_KEY, fontInfoFile(ATELIER_FONT.receipt))
    this.load.image(DEED_NAME_FONT_KEY, fontImageFile(ATELIER_FONT.deedName))
    this.load.json(DEED_NAME_FONT_INFO_KEY, fontInfoFile(ATELIER_FONT.deedName))
    this.load.image(SIGNATURE_FONT_KEY, fontImageFile(ATELIER_FONT.signature))
    this.load.json(SIGNATURE_FONT_INFO_KEY, fontInfoFile(ATELIER_FONT.signature))
    this.load.image(LABEL_FONT_KEY, fontImageFile(ATELIER_FONT.label))
    this.load.json(LABEL_FONT_INFO_KEY, fontInfoFile(ATELIER_FONT.label))
    this.load.spritesheet(ICONS_KEY, ICONS_IMAGE_FILE, { frameWidth: ICON_CELL_PX, frameHeight: ICON_CELL_PX })
    this.load.json(ICONS_INFO_KEY, ICONS_INFO_FILE)
    this.load.aseprite(LOADING_HEN.textureKey, LOADING_HEN.textureFile, LOADING_HEN.atlasFile)
    this.load.aseprite(STRAW_SPECKS.key, STRAW_SPECKS.textureFile, STRAW_SPECKS.atlasFile)
  }

  create(): void {
    const fonts = [
      [HUD_FONT_KEY, HUD_FONT_INFO_KEY],
      [BUTTON_FONT_KEY, BUTTON_FONT_INFO_KEY],
      [LABEL_FONT_KEY, LABEL_FONT_INFO_KEY],
      [COUNT_FONT_KEY, COUNT_FONT_INFO_KEY],
      [NAME_FONT_KEY, NAME_FONT_INFO_KEY],
      [PLAQUE_FONT_KEY, PLAQUE_FONT_INFO_KEY],
      [RECEIPT_FONT_KEY, RECEIPT_FONT_INFO_KEY],
      [DEED_NAME_FONT_KEY, DEED_NAME_FONT_INFO_KEY],
      [SIGNATURE_FONT_KEY, SIGNATURE_FONT_INFO_KEY],
    ] as const
    // Phaser counts transport failures separately from corrupt or undecodable responses.
    const missing =
      this.load.totalFailed > 0 ||
      fonts.some(([texture, info]) => !this.textures.exists(texture) || !this.cache.json.exists(info)) ||
      SCREEN_SCENE_IDS.some((key) => !this.textures.exists(key))
    if (missingStartupFiles(missing)) return
    for (const [texture, info] of fonts) registerAtelierFont(this, texture, info)
    this.scene.start(SCENE_KEY.title)
  }
}
