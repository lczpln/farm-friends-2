import { INTERIOR_MAP, type GameMap, type MapDoor, type MapId } from '@ff2/shared'
import Phaser from 'phaser'
import { TRAVEL_FADE_MS } from '../constants/camera'
import { DOOR_TARGET_PREFIX } from '../constants/interaction'
import { SCENE_KEY } from '../constants/scenes'
import { mapCurtainNow } from '../ui/MapLoading'

/** What a map's scene is started with after a trip through a door. */
export interface TravelSceneData {
  arrived: true
  /** Came by the mine cart (#184): the floor opens with the cart rolling in. */
  byCart?: boolean
}

/** The scene that plays each map. */
const SCENE_OF_MAP: Readonly<Record<MapId, string>> = {
  farm: SCENE_KEY.farm,
  [INTERIOR_MAP.estufa]: SCENE_KEY.farm,
  [INTERIOR_MAP.barn]: SCENE_KEY.farm,
  [INTERIOR_MAP.coop]: SCENE_KEY.farm,
  [INTERIOR_MAP.house]: SCENE_KEY.farm,
  vila: SCENE_KEY.village,
  mina: SCENE_KEY.mine,
  morro: SCENE_KEY.morro,
  'rio-estrada': SCENE_KEY.river,
  brejo: SCENE_KEY.brejo,
  'clinica-wilso': SCENE_KEY.clinic,
  trilha: SCENE_KEY.trail,
}

/** The door a `door:<name>` bubble target points at. */
export function doorOfTarget(map: GameMap, target: string): MapDoor | undefined {
  if (!target.startsWith(DOOR_TARGET_PREFIX)) return undefined
  const name = target.slice(DOOR_TARGET_PREFIX.length)
  return map.doors.find((door) => door.name === name)
}

/**
 * Fades the screen out, straight into the colour of the next map's loading curtain (no black blink between them), and
 * starts the scene of that map (the server already put the player there).
 */
export function fadeToMap(scene: Phaser.Scene, mapId: MapId): void {
  fadeToScene(scene, SCENE_OF_MAP[mapId], { arrived: true } satisfies TravelSceneData)
}

/** The same fade into the loading curtain, into any map scene with its data (a visit to a friend's farm, #168). */
export function fadeToScene(scene: Phaser.Scene, sceneKey: string, data: object): void {
  const camera = scene.cameras.main
  const { r, g, b } = Phaser.Display.Color.IntegerToRGB(mapCurtainNow().seen)
  camera.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => scene.scene.start(sceneKey, data))
  camera.fadeOut(TRAVEL_FADE_MS, r, g, b)
}

export function sceneOfMap(mapId: MapId): string {
  return SCENE_OF_MAP[mapId]
}
