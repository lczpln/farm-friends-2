import type { Room } from '@colyseus/sdk'
import type Phaser from 'phaser'
import type { Toast } from '../ui/kit/Toast'
import { Veil } from '../ui/kit/Veil'
import { TakenOverPanel } from '../ui/TakenOverPanel'
import { ConnectionWatch } from './ConnectionWatch'

export type { ConnectionWatch }

/** Travel and floor changes intentionally leave a room, even when reusing the same scene. */
export function watchMapRoom(
  scene: Phaser.Scene,
  room: Room,
  toast: Toast,
  leaving: () => boolean,
  comesInAgain = false,
): ConnectionWatch {
  const restart = () => {
    if (!leaving() && scene.scene.isActive()) scene.scene.restart({ splash: true })
  }
  return new ConnectionWatch(
    scene,
    room,
    { toast, veil: new Veil(scene), takenOver: new TakenOverPanel(scene, restart) },
    restart,
    leaving,
    comesInAgain,
  )
}
