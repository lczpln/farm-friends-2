import Phaser from 'phaser'
import { BACKGROUND_COLOUR, GAME_PARENT_ELEMENT_ID } from './constants/render'
import { ASSET_VERSION_PLUGIN_KEY } from './constants/assetVersions'
import { AssetVersionPlugin } from './scenes/AssetVersionPlugin'
import { BootScene } from './scenes/BootScene'
import { FarmScene } from './scenes/FarmScene'
import { VillageScene } from './scenes/VillageScene'
import { MineScene } from './scenes/MineScene'
import { TrailScene } from './scenes/TrailScene'
import { CharacterScene } from './scenes/entry/CharacterScene'
import { FarmCreationScene } from './scenes/entry/FarmCreationScene'
import { LoginScene } from './scenes/entry/LoginScene'
import { TitleScene } from './scenes/entry/TitleScene'
import { exposeEntryDebugApi } from './debug/entryDebugApi'
import { errorReporter } from './debug/errorReporter'
import { guardContextLoss } from './view/contextLostGuard'
import { keepLoopFocused } from './view/loopFocus'
import { computeViewport } from './view/viewport'
import { keepAudioRunning } from './audio/audioResume'

// First, so an error while the game starts is reported too.
errorReporter.install()

const fit = () => computeViewport(window.innerWidth, window.innerHeight, window.devicePixelRatio)
const viewport = fit()

const game = new Phaser.Game({
  type: Phaser.WEBGL,
  parent: GAME_PARENT_ELEMENT_ID,
  backgroundColor: BACKGROUND_COLOUR,
  pixelArt: true,
  roundPixels: true,
  scale: { mode: Phaser.Scale.NONE, width: viewport.width, height: viewport.height, zoom: viewport.cssZoom },
  input: { activePointers: 2 },
  plugins: { scene: [{ key: ASSET_VERSION_PLUGIN_KEY, plugin: AssetVersionPlugin }] },
  scene: [
    BootScene,
    TitleScene,
    LoginScene,
    CharacterScene,
    FarmCreationScene,
    FarmScene,
    VillageScene,
    MineScene,
    TrailScene,
  ],
})

guardContextLoss(game.canvas)
keepLoopFocused(game)
if (game.sound instanceof Phaser.Sound.WebAudioSoundManager) keepAudioRunning(game.sound.context)
exposeEntryDebugApi(game)

/**
 * A phone's keyboard shrinks the window while a text field is being typed into. Laying the screen out again for it
 * would rebuild the field and close the keyboard (which grows the window back, another relayout): keep the game's
 * size while typing, and fit it again on the resize that comes when the keyboard closes.
 */
const typing = () => document.activeElement instanceof HTMLInputElement

window.addEventListener('resize', () => {
  if (typing()) return
  const next = fit()
  game.scale.resize(next.width, next.height)
  game.scale.setZoom(next.cssZoom)
})
