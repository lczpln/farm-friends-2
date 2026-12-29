import { HORSE_MSG } from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { CHARACTER_CYCLE } from '../constants/character'
import { WHISTLE_BLOW } from '../constants/horses'
import type { Player } from '../entities/Player'
import { sendIfOpen } from '../net/sendIfOpen'
import type { BagPanel } from '../ui/BagPanel'

export interface WhistleParts {
  room: Room
  player: Player
  audio: GameAudio
  bag: BagPanel
  report: () => void
  dropWork?: () => void
}

/**
 * Blowing the horse's whistle (#888): the Bolsa closes at once, so one sees the farmer blow it and the horse come running
 * (Lucas 2026-12-28). The room says where it stops; `WaitingHorses` runs it there.
 */
export class Whistle {
  private isBlowing = false

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly parts: WhistleParts,
  ) {}

  blow(): void {
    if (this.isBlowing) return
    this.isBlowing = true
    const { room, player, audio, bag, report, dropWork } = this.parts
    bag.close()
    dropWork?.()
    player.stopPath()
    player.startWork(CHARACTER_CYCLE.whistle)
    const { notesMs, ms } = WHISTLE_BLOW
    for (const note of notesMs) this.scene.time.delayedCall(note, () => audio.play(SOUND.horseWhistle, 0))
    this.scene.time.delayedCall(notesMs[0], () => {
      // It comes to where they stand now.
      report()
      sendIfOpen(room, HORSE_MSG.whistle)
    })
    this.scene.time.delayedCall(ms, () => {
      this.isBlowing = false
      if (player.isDoing(CHARACTER_CYCLE.whistle)) player.endWork()
    })
  }
}
