import { hasUnreadMineLetter, isMineOpen, MINE_DOOR, type GameMap, type MapDoor, type PlayerDoc } from '@ff2/shared'
import type Phaser from 'phaser'
import { BOARDED_MOUTH_SOUND, SOUND } from '../constants/audio'
import { UNLOCK_ICON } from '../constants/mailbox'
import { ACTION, DOOR_TARGET_PREFIX } from '../constants/interaction'
import { MINE_MOUTH_FEEL, MINE_MOUTH_FRAME, MINE_PIN, MINE_TEXT } from '../constants/mine'
import type { ActionExtras } from '../interaction/ActionBubbles'
import type { Interactions } from '../interaction/Interactions'
import type { Toast } from '../ui/kit/Toast'
import { pieceNameOf } from '../world/pieceName'

/** What a tap on the mouth or its door opens bubbles for. */
const MOUTH_TARGET = `${DOOR_TARGET_PREFIX}${MINE_DOOR}`

/**
 * A Lavra's mouth in the clearing past the Morro's bridge (#184): boarded until the player read Dona Cida's letter, open after.
 * Tapping it offers its door. While boarded the bubble is greyed with a padlock, and a tap on it gets the soft no:
 * the boards rattle and creak and a toast says it is shut, pointing to the mailbox when her letter waits there unread, so a
 * player who skips the mail is never stuck.
 */
export class MineMouth {
  private readonly image: Phaser.GameObjects.Image | undefined
  private readonly door: MapDoor | undefined

  constructor(
    private readonly scene: Phaser.Scene,
    map: GameMap,
    pieceImages: readonly Phaser.GameObjects.Image[],
    doc: PlayerDoc,
  ) {
    this.image = pieceImages.find((image) => pieceNameOf(image) === MINE_MOUTH_FRAME.boarded)
    // Set before the lights are laid: the open mouth's lanterns light the yard at night, the boarded one's are out.
    if (this.image && isMineOpen(doc)) this.image.setFrame(MINE_MOUTH_FRAME.open).setName(MINE_MOUTH_FRAME.open)
    this.door = map.doors.find((door) => door.name === MINE_DOOR)
  }

  /** Tapping the mouth opens its door's bubbles. */
  takeTaps(interactions: Interactions): void {
    if (this.image && this.door) interactions.addGate(this.door, this.image)
  }

  /**
   * Going in wears the icon of the pin that points here, greyed with a padlock while the mouth is boarded. It never says when it
   * opens (Lucas 2026-12-26). Other targets keep their own look.
   */
  bubbleLook(target: string, doc: PlayerDoc): ActionExtras {
    return target === MOUTH_TARGET ? { [ACTION.travel]: { iconId: MINE_PIN.icon, locked: !isMineOpen(doc) } } : {}
  }

  /** Whether a greyed bubble that was tapped is the boarded mouth's. */
  isMouthTarget(target: string): boolean {
    return target === MOUTH_TARGET
  }

  /** Whether a refused trip through this door is the boarded mouth's. */
  isMouthDoor(door: string): boolean {
    return door === MINE_DOOR
  }

  /** The boarded mouth's answer: the soft no, the boards rattle, a toast that says why. */
  refuse(doc: PlayerDoc, toast: Toast, play: (id: string) => void): void {
    play(SOUND.denied)
    play(BOARDED_MOUTH_SOUND)
    const text = hasUnreadMineLetter(doc) ? MINE_TEXT.boardedLetterWaiting : MINE_TEXT.boarded
    toast.show(text, UNLOCK_ICON.mina)
    const image = this.image
    if (!image) return
    const x = image.x
    this.scene.tweens.killTweensOf(image)
    image.x = x
    this.scene.tweens.add({
      targets: image,
      x: x + MINE_MOUTH_FEEL.joltPx,
      duration: MINE_MOUTH_FEEL.joltMs,
      yoyo: true,
      repeat: MINE_MOUTH_FEEL.jolts - 1,
      onComplete: () => image.setX(x),
    })
  }
}
