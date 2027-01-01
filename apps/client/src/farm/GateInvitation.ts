import { atDensity, DANCE, FARM_MSG, rehearsalSpot, tileToWorld, vec2, type PlayerDoc, type Vec2 } from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type Phaser from 'phaser'
import { DEPTH } from '../constants/depth'
import { sendIfOpen } from '../net/sendIfOpen'
import { addIcon } from '../ui/icons'
import type { Toast } from '../ui/kit/Toast'
import { OnFirstOpen } from '../ui/window/OnFirstOpen'
import { InvitationPaper } from './InvitationPaper'

const RETRY_MS = 2500

export class GateInvitation {
  private readonly spot: Vec2
  private readonly marks: Phaser.GameObjects.Image[]
  private askedAt?: number
  private readonly paper: OnFirstOpen<InvitationPaper>

  constructor(
    private readonly scene: Phaser.Scene,
    entrance: Vec2,
    private readonly room: Room,
    private readonly doc: PlayerDoc,
    play: (key: string) => void,
  ) {
    this.paper = new OnFirstOpen(() => new InvitationPaper(scene, play))
    this.spot = rehearsalSpot(entrance)
    const { x, y } = tileToWorld(this.spot.x, this.spot.y, vec2())
    const mark = (id: string, dx: number, dy: number, angle: number, size: number) => {
      return addIcon(scene, x + atDensity(dx), y + atDensity(dy), id)
        .setDisplaySize(atDensity(size), atDensity(size))
        .setAngle(angle)
        .setDepth(DEPTH.flatPieces)
    }
    this.marks = [
      mark('pegada-botina', 31, -3, -112, 10),
      mark('pegada-botina', 22, 4, -116, 10),
      mark('pegada-lobo', 11, 4, -105, 11),
      mark('carta', 0, 0, -12, 13),
    ]
  }

  get isOpen(): boolean {
    return this.paper.isOpen
  }

  update(position: Vec2, toast: Toast) {
    if (this.marks.length === 0 || toast.shownText !== null || this.doc.energy.sleep) return
    if (!this.doc.story.seen.includes(DANCE.note)) {
      if (Math.hypot(position.x - this.spot.x, position.y - this.spot.y) > DANCE.reach) return
      const now = this.scene.time.now
      if (this.askedAt !== undefined && now - this.askedAt < RETRY_MS) return
      if (sendIfOpen(this.room, FARM_MSG.readInvitation, {})) this.askedAt = now
      return
    }
    for (const mark of this.marks) mark.destroy()
    this.marks.length = 0
    if (this.askedAt !== undefined) this.paper.get().unfold()
  }
}
