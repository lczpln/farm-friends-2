import type { Room } from '@colyseus/sdk'
import type Phaser from 'phaser'
import type { Toast } from '../ui/kit/Toast'
import { Veil } from '../ui/kit/Veil'
import { TakenOverPanel } from '../ui/TakenOverPanel'
import { OnFirstOpen } from '../ui/window/OnFirstOpen'
import { ConnectionWatch } from './ConnectionWatch'

export type { ConnectionWatch }

export interface MapRoomWatch {
  /** The seat is given up on purpose: its closing is no news. */
  leaving: () => boolean
  /** The map comes in again after a drop instead of going on where it was. */
  comesInAgain: boolean
  /** What the scene starts again with once the seat is gone for good. */
  startWith: () => object
}

/** Travel and floor changes intentionally leave a room, even when reusing the same scene. */
export function watchMapRoom(
  scene: Phaser.Scene,
  room: Room,
  toast: Toast,
  { leaving, comesInAgain, startWith }: MapRoomWatch,
): ConnectionWatch {
  const restart = () => {
    if (!leaving() && scene.scene.isActive()) scene.scene.restart(startWith())
  }
  return new ConnectionWatch(
    scene,
    room,
    { toast, veil: new Veil(scene), takenOver: new OnFirstOpen(() => new TakenOverPanel(scene, restart)) },
    restart,
    leaving,
    comesInAgain,
  )
}
