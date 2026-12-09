import type { GameMap, MapDoor, MapId } from '@ff2/shared'
import Phaser from 'phaser'
import { TRAVEL_FADE_MS } from '../constants/camera'
import { DOOR_TARGET_PREFIX } from '../constants/interaction'
import { SCENE_KEY } from '../constants/scenes'

/** What a map's scene is started with after a trip through a door. */
export interface TravelSceneData {
  arrived: true
}

/** The scene that plays each map. */
const SCENE_OF_MAP: Readonly<Record<MapId, string>> = { farm: SCENE_KEY.farm, vila: SCENE_KEY.village }

/** The door a `door:<name>` bubble target points at. */
export function doorOfTarget(map: GameMap, target: string): MapDoor | undefined {
  if (!target.startsWith(DOOR_TARGET_PREFIX)) return undefined
  const name = target.slice(DOOR_TARGET_PREFIX.length)
  return map.doors.find((door) => door.name === name)
}

/** Fades the screen out and starts the scene of another map (the server already put the player there). */
export function fadeToMap(scene: Phaser.Scene, mapId: MapId): void {
  const camera = scene.cameras.main
  const arrived: TravelSceneData = { arrived: true }
  camera.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => scene.scene.start(SCENE_OF_MAP[mapId], arrived))
  camera.fadeOut(TRAVEL_FADE_MS)
}

/** The new map fades in from black. */
export function fadeInMap(scene: Phaser.Scene): void {
  scene.cameras.main.fadeIn(TRAVEL_FADE_MS)
}

export function sceneOfMap(mapId: MapId): string {
  return SCENE_OF_MAP[mapId]
}
