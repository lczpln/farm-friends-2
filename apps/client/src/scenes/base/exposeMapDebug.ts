import { doorCentre } from '@ff2/shared'
import type { WorldDebugSource } from '../../debug/worldDebugApi'
import { exposeWorldDebugApi } from '../../debug/worldDebugApi'
import type { SceneReactions } from '../../reactions/SceneReactions'
import type { MapAir } from './OpenAir'
import type { MapParts } from './MapParts'

/** What scripted checks read of any map (`window.__ff2world`), with what the map adds of its own. */
export function exposeMapDebug(
  scene: MapParts,
  { air, reactions }: { air: MapAir | undefined; reactions: SceneReactions },
  own: Partial<WorldDebugSource>,
): void {
  const { bag, fishing } = scene
  exposeWorldDebugApi(scene.game, scene, {
    bagPanel: bag,
    player: scene.player,
    bubbles: scene.bubbles,
    walkTo: (u, v) => scene.walker.walkTo(u, v),
    queue: () => scene.queue,
    otherPlayers: () => scene.remote.names,
    lighting: () => scene.lighting.state(),
    ...(air?.state && { weather: () => air.state!() }),
    stickers: () => reactions.stickers.tags,
    bagCell: (index) => bag.cellCentre(index),
    bagTab: (index) => bag.tabCentre(index),
    trailDoors: () =>
      scene.map.doors.map((door) => {
        const { x, y } = doorCentre(door)
        return { name: door.name, u: x, v: y }
      }),
    ...(fishing && { riverFishing: () => fishing.state() }),
    ...own,
  })
}
