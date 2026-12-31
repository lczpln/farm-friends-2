import type Phaser from 'phaser'
import { FRIENDS_TEXT, UNFRIEND_PAPER } from '../../constants/friends'
import { AskPaper, type AskPlace } from '../kit/AskPaper'

/** The question before a friendship ends, over the friends sheet: "Desfazer amizade com" over the name. */
export class UnfriendPaper extends AskPaper {
  private friend = ''

  constructor(scene: Phaser.Scene, onYes: (name: string) => void, onNo: () => void) {
    const { question, no, yes } = FRIENDS_TEXT.unfriend
    super(scene, {
      look: UNFRIEND_PAPER,
      lines: [question, ''],
      no,
      yes,
      ends: true,
      onNo,
      onYes: () => onYes(this.friend),
    })
  }

  /** Asks about one friend, over the middle of the sheet. */
  askAbout(friend: string, place: AskPlace): void {
    this.friend = friend
    this.setLine(1, FRIENDS_TEXT.unfriend.who(friend)).ask(place)
  }
}
