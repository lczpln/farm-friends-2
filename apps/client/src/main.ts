import Phaser from 'phaser'
import versions from 'virtual:asset-versions'
import { BACKGROUND_COLOUR, GAME_PARENT_ELEMENT_ID } from './constants/render'
import { ASSET_VERSION_PLUGIN_KEY } from './constants/assetVersions'
import { FIRST_GRAPHICS_LEVEL } from './constants/graphics'
import { AssetVersionPlugin } from './scenes/AssetVersionPlugin'
import { versionedUrl } from './scenes/versionedUrl'
import { BootScene } from './scenes/BootScene'
import { FarmScene } from './scenes/FarmScene'
import { VillageScene } from './scenes/VillageScene'
import { ForestScene } from './scenes/ForestScene'
import { BrejoScene } from './scenes/BrejoScene'
import { ClinicScene } from './scenes/ClinicScene'
import { RiverScene } from './scenes/RiverScene'
import { MineScene } from './scenes/MineScene'
import { TrailScene } from './scenes/TrailScene'
import { MapViewerScene } from './mapViewer/MapViewerScene'
import { CharacterScene } from './scenes/entry/CharacterScene'
import { FarmCreationScene } from './scenes/entry/FarmCreationScene'
import { LoginScene } from './scenes/entry/LoginScene'
import { TitleScene } from './scenes/entry/TitleScene'
import { exposeEntryDebugApi } from './debug/entryDebugApi'
import { errorReporter } from './debug/errorReporter'
import { guardContextLoss } from './view/contextLostGuard'
import { createNoMsaaCanvas, installHiDpiCanvas } from './view/hiDpiCanvas'
import { keepLoopFocused } from './view/loopFocus'
import { keepScreenAwake } from './view/screenAwake'
import { computeViewport } from './view/viewport'
import { installWholeTextureNumber } from './view/wholeTextureNumber'
import { keepAudioRunning } from './audio/audioResume'
import { keepMediaChannel } from './audio/mediaUnlock'
import { DEBUG_GRAPHICS } from './debug/debugFlags'
import { graphics } from './graphics/Graphics'
import { browserPush } from './push/browserPush'
import { PushAlerts } from './push/PushAlerts'
import { VoiceChat } from './voice/VoiceChat'
import { SILENT_CLIP_URL } from './constants/mediaUnlock'
import { SoundPrefs } from './state/SoundPrefs'

// First, so an error while the game starts is reported too.
errorReporter.install()

const host = document.getElementById(GAME_PARENT_ELEMENT_ID)!
const desktopPointer = window.matchMedia('(hover: hover) and (pointer: fine)')
const fit = () => computeViewport(host.clientWidth, host.clientHeight, desktopPointer.matches)
const viewport = fit()

// Scripted E2E builds run in software WebGL (SwiftShader) on 2-core CI runners; keep functional
// tests fast by falling back to 1x NEAREST rendering there while real builds use HiDPI + smoothPixelArt.
const scriptedBuild = import.meta.env.MODE !== 'deploy' && import.meta.env.VITE_E2E === '1'

// A scripted build draws the same on every run: nothing may change under a test or a measure.
graphics.start(scriptedBuild ? FIRST_GRAPHICS_LEVEL : DEBUG_GRAPHICS)

const game = new Phaser.Game({
  type: Phaser.WEBGL,
  canvas: scriptedBuild ? undefined : createNoMsaaCanvas(),
  parent: GAME_PARENT_ELEMENT_ID,
  backgroundColor: BACKGROUND_COLOUR,
  pixelArt: scriptedBuild,
  smoothPixelArt: !scriptedBuild,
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
    ForestScene,
    RiverScene,
    BrejoScene,
    ClinicScene,
    TrailScene,
    MapViewerScene,
  ],
})

// Phaser makes the batches it draws with when the renderer boots, just before the game is ready.
game.events.once(Phaser.Core.Events.READY, () => installWholeTextureNumber(game))
const syncHiDpi = scriptedBuild ? () => {} : installHiDpiCanvas(game)
guardContextLoss(game.canvas)
keepLoopFocused(game)
keepScreenAwake()
if (game.sound instanceof Phaser.Sound.WebAudioSoundManager) {
  keepAudioRunning(game.sound.context)
  const channel = keepMediaChannel(SoundPrefs.of(game), versionedUrl(SILENT_CLIP_URL, versions))
  VoiceChat.install(game, game.sound, channel)
}
PushAlerts.install(game, browserPush)
exposeEntryDebugApi(game)

/**
 * A phone's keyboard shrinks the window while a text field is being typed into. Laying the screen out again for it
 * would rebuild the field and close the keyboard (which grows the window back, another relayout): keep the game's
 * size while typing, and fit it again on the resize that comes when the keyboard closes.
 */
const typing = () => document.activeElement instanceof HTMLInputElement

const refit = () => {
  if (typing() || !host.clientWidth || !host.clientHeight) return
  const next = fit()
  if (next.width !== game.scale.width || next.height !== game.scale.height) game.scale.resize(next.width, next.height)
  if (next.cssZoom !== game.scale.zoom) game.scale.setZoom(next.cssZoom)
  syncHiDpi()
}
new ResizeObserver(refit).observe(host)
desktopPointer.addEventListener('change', refit)
window.addEventListener('focusout', () => requestAnimationFrame(refit))
