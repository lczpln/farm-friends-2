import { giftsLeft, type EpochMs, type PlayerDoc } from '@ff2/shared'
import Phaser from 'phaser'
import { AccountError } from '../../account/AccountGateway'
import { SOUND } from '../../constants/audio'
import { GIFT_FEEL, GIFT_ICON, GIFT_REFUSAL_FALLBACK, GIFT_REFUSAL_TEXT, GIFT_TEXT } from '../../constants/gifts'
import { UI_DEPTH } from '../../constants/ui'
import { shippingDeal, giftEntries, giftLock } from '../../farm/bagViews'
import { FriendBook } from '../../state/FriendBook'
import type { BagPanel, BagView } from '../BagPanel'
import type { FarmHud } from '../FarmHud'
import { FlyingIcons, type ScreenPoint } from '../kit/FlyingIcons'
import type { Toast } from '../kit/Toast'
import { OnFirstOpen } from '../window/OnFirstOpen'
import { GiftPaper, type GiftStack } from './GiftPaper'

export interface GiftFlowParts {
  scene: Phaser.Scene
  /** The Bolsa (made after the HUD, which already asks whether a gift is left). */
  bag: () => BagPanel
  /** The player's doc as the screen shows it (the room sends it again after a gift). */
  doc: () => PlayerDoc
  now: () => EpochMs
  /** Made after this: it has the friends sheet the player comes back to. */
  hud: () => Pick<FarmHud, 'backToFriends' | 'notify'>
  /** Made after the HUD too. */
  toast: () => Toast
  play: (id: string) => void
}

/**
 * Presentear (#195): the friends list's button opens the Bolsa on a "Para Iara" tab; a tap on a stack raises the gift
 * paper (how many, then the wrapped box sends). The server moves the units; on its yes the item flies off the top of
 * the screen, the friends list comes back in the Bolsa's place and a notice on it says it went (Lucas 2026-12-30). The
 * Bolsa itself changes when the room sends the doc again.
 */
export class GiftFlow {
  private readonly paper: OnFirstOpen<GiftPaper>
  private readonly flying: FlyingIcons
  private readonly view: BagView
  private friend = ''
  private busy = false

  constructor(private readonly parts: GiftFlowParts) {
    const { scene, play } = parts
    this.paper = new OnFirstOpen(
      () => new GiftPaper(scene, play, (stack, qty, from) => void this.send(stack, qty, from), SOUND.tap),
    )
    this.flying = new FlyingIcons(scene, UI_DEPTH + GIFT_FEEL.depth)
    this.view = {
      tabIcon: GIFT_ICON.gift,
      title: () => GIFT_TEXT.tab(this.friend),
      emptyTitle: GIFT_TEXT.emptyBag,
      entries: () => giftEntries(parts.doc()),
      // What the stack is worth at Danilo's price, as in the Bolsa (#350): the friend sees the size of the gift.
      dealOf: shippingDeal,
      onTap: (entry) => {
        const lock = giftLock(parts.doc(), entry.itemId)
        if (lock) {
          // A paper left from the stack tapped before would still send that one.
          this.putAway()
          play(SOUND.denied)
          parts.toast().show(lock, entry.itemId)
          return
        }
        play(SOUND.tap)
        const stack = { itemId: entry.itemId, quality: entry.quality, qty: entry.qty }
        this.paper.get().show(this.friend, stack, this.left(), () => {
          const { sheetCentreX, sheetTop } = parts.bag()
          return { centreX: sheetCentreX, bagTop: sheetTop }
        })
      },
    }
    // The paper belongs to the gift tab: closing the Bolsa or leaving the tab puts it away.
    const watch = () => {
      if (this.paper.isOpen && !parts.bag().isShowing(this.view)) this.putAway()
    }
    scene.events.on(Phaser.Scenes.Events.UPDATE, watch)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, watch))
  }

  /** Item units the player may still give today. */
  private left(): number {
    return giftsLeft(this.parts.doc(), this.parts.now())
  }

  /** Presentear on a friend's line: the Bolsa opens on their tab, unless no gift is left today. */
  start(name: string): void {
    const { bag, toast, play } = this.parts
    if (this.left() <= 0) {
      play(SOUND.denied)
      toast().show(GIFT_TEXT.noneLeft, GIFT_ICON.gift)
      return
    }
    this.friend = name
    this.putAway()
    bag().open([this.view])
  }

  /** Scripted checks: the paper's planks and how many it gives. */
  get giftPaper(): GiftPaper | undefined {
    return this.paper.made
  }

  private putAway(): void {
    if (this.paper.isOpen) this.paper.get().close()
  }

  private async send(stack: GiftStack, qty: number, from: ScreenPoint): Promise<void> {
    if (this.busy) return
    const { bag, hud, toast, play, scene } = this.parts
    const name = this.friend
    this.busy = true
    try {
      const reply = await FriendBook.of(scene.game).gift({ name, itemId: stack.itemId, quality: stack.quality, qty })
      play(SOUND.confirm)
      this.putAway()
      const off = { x: from.x, y: -GIFT_FEEL.offTop }
      this.flying.fly(stack.itemId, from, () => off, Math.min(qty, 3), undefined, {
        ms: GIFT_FEEL.flyMs,
        arc: GIFT_FEEL.arc,
        endScale: 1,
      })
      // Whoever left the gift tab while the server answered went somewhere else: only the notice follows them.
      if (bag().isShowing(this.view)) {
        bag().close()
        hud().backToFriends(reply.giftsLeft)
      }
      hud().notify(toast(), GIFT_TEXT.sent(reply.name), GIFT_ICON.gift)
    } catch (error) {
      play(SOUND.denied)
      const code = error instanceof AccountError ? error.code : undefined
      const text =
        code && code in GIFT_REFUSAL_TEXT ? GIFT_REFUSAL_TEXT[code as keyof typeof GIFT_REFUSAL_TEXT] : undefined
      toast().show(text ?? GIFT_REFUSAL_FALLBACK, GIFT_ICON.gift)
    } finally {
      this.busy = false
    }
  }
}
