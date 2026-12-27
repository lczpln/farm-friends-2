import type { Room } from '@colyseus/sdk'
import { FARM_MSG, type EquipFishingGearRequest, type FishingGearReply } from '@ff2/shared'
import type { GameAudio } from '../audio/GameAudio'
import { ANA_SHOP } from '../constants/anaShop'
import { SOUND } from '../constants/audio'
import { equipMessage } from '../farm/bagViews'
import { onRoomMessage } from '../net/onRoomMessage'
import { sendIfOpen } from '../net/sendIfOpen'
import type { PlayerStore } from '../state/PlayerStore'
import type { BagPanel } from '../ui/BagPanel'
import type { Toast } from '../ui/kit/Toast'

export interface GearSwitchParts {
  store: PlayerStore
  bag: BagPanel
  toast: Toast
  audio: GameAudio
}

/** Says and sounds which rod or bait is in use now, or that it could not be changed. */
export function tellGear({ store, bag, toast, audio }: GearSwitchParts, itemId: string, isRefused: boolean): void {
  audio.play(isRefused ? SOUND.denied : SOUND.toolTaken)
  if (isRefused) toast.show(ANA_SHOP.unavailable)
  else toast.showAbove(bag.isOpen ? bag.sheetTop : Infinity, equipMessage(store.doc, itemId), itemId)
}

/**
 * Changes the rod or the bait from the Bolsa on a map played without a `FarmSession` (village, trail, Morro, mine). A new
 * map gives its Bolsa `equip`, so gear changes everywhere (Lucas 2026-12-27).
 */
export class GearSwitch {
  /** Until the room answers, so a double tap does not take the bait off again. */
  private isWaiting = false

  constructor(
    private readonly room: Room,
    private readonly parts: GearSwitchParts,
  ) {
    onRoomMessage<FishingGearReply>(room, FARM_MSG.fishingGearResult, (reply) => this.answered(reply))
    // An answer lost with the connection never comes.
    room.onDrop(() => {
      this.isWaiting = false
    })
  }

  equip(itemId: string): void {
    if (this.isWaiting) return
    this.isWaiting = sendIfOpen(this.room, FARM_MSG.equipFishingGear, { itemId } satisfies EquipFishingGearRequest)
  }

  private answered({ action, doc, itemId, refusal }: FishingGearReply): void {
    if (action !== 'equip') return
    this.isWaiting = false
    const { store, bag } = this.parts
    Object.assign(store.doc, doc)
    tellGear(this.parts, itemId, !!refusal)
    store.changed()
    bag.refresh()
  }
}
