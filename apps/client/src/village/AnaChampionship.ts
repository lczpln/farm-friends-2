import { VILLAGE_MSG, type ChampionshipReply } from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type Phaser from 'phaser'
import { CHAMPIONSHIP_ICON, CHAMPIONSHIP_TEXT, championshipLines } from '../constants/championship'
import { DEBUG_CHAMPIONSHIP_TALK } from '../debug/debugFlags'
import { onRoomMessage } from '../net/onRoomMessage'
import { sendIfOpen } from '../net/sendIfOpen'
import type { Toast } from '../ui/kit/Toast'
import { ChampionshipSheet } from './ChampionshipSheet'
import type { NpcTalk } from './NpcTalk'

export interface AnaChampionshipParts {
  scene: Phaser.Scene
  room: Room
  talk: NpcTalk
  toast: Toast
  play: (id: string) => void
  now: () => number
  corner: () => { right: number; top: number }
}

/** Ana's trophy bubble (#930): asks the room how the week's championship goes and shows the answer. */
export class AnaChampionship {
  readonly sheet: ChampionshipSheet
  private asked = false

  constructor(private readonly parts: AnaChampionshipParts) {
    const { scene, room, corner, play, now } = parts
    this.sheet = new ChampionshipSheet(scene, corner, play, now)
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
    const { toast, talk, now } = this.parts
    if (!this.asked) return
    this.asked = false
    if (!reply) toast.show(CHAMPIONSHIP_TEXT.over, CHAMPIONSHIP_ICON)
    else if (DEBUG_CHAMPIONSHIP_TALK) talk.say('ana', championshipLines(reply, now()))
    else this.sheet.open(reply)
  }
}
