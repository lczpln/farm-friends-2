import type Phaser from 'phaser'
import { MENU_SCENE } from '../../constants/entryArt'
import { UI_DEPTH } from '../../constants/ui'

/** The wood strap a sheet hangs by from what opened it on the HUD (`layer` over UI_DEPTH), its foot at its place. */
export function addStrap(scene: Phaser.Scene, layer: number): Phaser.GameObjects.Image {
  return scene.add
    .image(0, 0, MENU_SCENE.strap)
    .setOrigin(0.5, 1)
    .setScrollFactor(0)
    .setDepth(UI_DEPTH + layer)
}
