import Phaser from 'phaser'
import { BACKGROUND_COLOUR, GAME_PARENT_ELEMENT_ID } from './constants/render'
import { BootScene } from './scenes/BootScene'
import { FarmScene } from './scenes/FarmScene'
import { computeViewport } from './view/viewport'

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
  scene: [BootScene, FarmScene],
})

window.addEventListener('resize', () => {
  const next = fit()
  game.scale.resize(next.width, next.height)
  game.scale.setZoom(next.cssZoom)
})
