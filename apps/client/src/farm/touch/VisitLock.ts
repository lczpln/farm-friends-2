import { SOUND } from '../../constants/audio'
import { ACTION, ACTION_ICONS, type ActionId, BUBBLE_LOCKED } from '../../constants/interaction'
import { WILD_TEXT } from '../../constants/wilds'
import { isLockedOnVisit, lockedLineIsFishing } from '../visitorRules'
import type { FarmTouchParts } from './FarmTouchParts'

/** Locked bubbles whose usual icon turns into a blank disc when greyed (a coin): the thing itself instead (#439). */
export const LOCKED_ICON_ON_VISIT: Partial<Record<ActionId, string>> = { [ACTION.ship]: 'caixote' }

/** What a visitor may not do on a friend's farm: shown locked, and refused softly (#405). */
export class VisitLock {
  /** A visitor was told once that clearing a friend's farm is not theirs (#405). */
  private toldLocked = false

  constructor(private readonly parts: FarmTouchParts) {}

  /** On a friend's farm a visitor only walks, fishes and takes (#405, #439): every other bubble shows locked. */
  locks(action: ActionId): boolean {
    return !this.parts.session.canWork && isLockedOnVisit(action)
  }

  /** The soft no to a locked bubble: it shook; a quieter denied sound, and the line once per visit. */
  refuse(action: ActionId): void {
    const p = this.parts
    p.audio.play(SOUND.denied, undefined, BUBBLE_LOCKED.deniedVolume)
    if (this.toldLocked) return
    this.toldLocked = true
    if (lockedLineIsFishing(action)) p.toast.show(WILD_TEXT.lockedOnVisit, ACTION_ICONS[ACTION.fish])
    else p.toast.show(WILD_TEXT.ownerOnly)
  }
}
