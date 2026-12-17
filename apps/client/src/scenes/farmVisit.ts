import type Phaser from 'phaser'
import { SCENE_KEY } from '../constants/scenes'
import type { FarmSceneData } from './entry/entryScreen'

/**
 * Takes the player to a friend's farm (#166, Visitar on the friends list), from the farm or the village: the farm scene
 * loads it behind the loading hen and the server seats them as a visitor, only if they are friends.
 */
export function startFarmVisit(scene: Phaser.Scene, farm: string): void {
  scene.scene.start(SCENE_KEY.farm, { visit: farm } satisfies FarmSceneData)
}
