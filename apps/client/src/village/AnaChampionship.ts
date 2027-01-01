import { VILLAGE_MSG, type ChampionshipReply } from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type Phaser from 'phaser'
import { CHAMPIONSHIP_ICON, CHAMPIONSHIP_TEXT } from '../constants/championship'
import { onRoomMessage } from '../net/onRoomMessage'
import { sendIfOpen } from '../net/sendIfOpen'
import type { Toast } from '../ui/kit/Toast'
import { OnFirstOpen } from '../ui/window/OnFirstOpen'
import { ChampionshipSheet } from './ChampionshipSheet'

export interface AnaChampionshipParts {
  scene: Phaser.Scene
  room: Room
  toast: Toast
  play: (id: string) => void
  now: () => number
  corner: () => { right: number; top: number }
}

/** Ana's trophy bubble (#930): asks the room how the week's championship goes and shows the answer. */
export class AnaChampionship {
  private readonly sheet: OnFirstOpen<ChampionshipSheet>
  private asked = false

  constructor(private readonly parts: AnaChampionshipParts) {
    const { scene, room, corner, play, now } = parts
    this.sheet = new OnFirstOpen(() => new ChampionshipSheet(scene, corner, play, now))
    onRoomMessage<ChampionshipReply | null>(room, VILLAGE_MSG.championship, (reply) => this.show(reply))
  }

  /** Whether one is on, as the village's state says: only then has she the bubble. */
  get isOn(): boolean {
    return !!(this.parts.room.state as { championshipFish?: string }).championshipFish
  }

  /** The farmer is beside her. */
  ask(): void {
    this.asked = true
    sendIfOpen(this.parts.room, VILLAGE_MSG.askChampionship, {})
  }

  private show(reply: ChampionshipReply | null): void {
    if (!this.asked) return
    this.asked = false
    if (!reply) this.parts.toast.show(CHAMPIONSHIP_TEXT.over, CHAMPIONSHIP_ICON)
    else this.sheet.get().open(reply)
  }
}
