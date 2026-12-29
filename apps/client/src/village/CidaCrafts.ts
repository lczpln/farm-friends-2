import {
  countOf,
  craftBlock,
  craftShortOf,
  FORGE_CRAFTS,
  FORGE_REFUSAL,
  forgeCraftOf,
  raresOwned,
  VILLAGE_MSG,
  VILLAGE_OPEN_MINUTE,
  brazilMinuteOfDay,
  type CraftRequest,
  type CraftResultReply,
  type ForgeCraft,
} from '@ff2/shared'
import { SOUND } from '../constants/audio'
import { CRAFT_TEXT, FORGE_FEEL, FORGE_REFUSAL_TEXT, FORGE_TEXT, SMELT_FEEL } from '../constants/forge'
import { COIN_ICON, MONEY_FLIGHT } from '../constants/ui'
import { onRoomMessage } from '../net/onRoomMessage'
import { sendIfOpen } from '../net/sendIfOpen'
import type { BagAction, BagEntry, BagLine, BagView } from '../ui/BagPanel'
import type { Deal } from '../ui/bag/footerDeal'
import { levelLock } from '../ui/bag/shopModel'
import { formatReis } from '../ui/formatReis'
import type { ScreenPoint } from '../ui/kit/FlyingIcons'
import { payFee } from '../ui/kit/payCoins'
import type { CidaSmeltParts } from './CidaSmelt'

/** What Dona Cida makes besides tools (`FORGE_CRAFTS`): paid at her anvil or on the board, it comes by mail at 05:00. */
export class CidaCrafts {
  readonly view: BagView
  private at: CraftRequest['at'] = 'anvil'
  private busy = false
  private lastCentre: ScreenPoint | undefined

  constructor(private readonly parts: CidaSmeltParts) {
    this.view = {
      shop: true,
      heading: CRAFT_TEXT.heading,
      tabIcon: FORGE_CRAFTS[0]!.itemId,
      title: () => CRAFT_TEXT.tab,
      emptyTitle: CRAFT_TEXT.heading,
      entries: () => FORGE_CRAFTS.map((craft) => this.entryOf(craft)),
      dealOf: ({ itemId }) => this.dealOf(forgeCraftOf(itemId)!),
      detailsOf: ({ itemId }) => this.detailsOf(forgeCraftOf(itemId)!),
      actionOf: ({ itemId }) => this.actionOf(forgeCraftOf(itemId)!),
    }
    onRoomMessage<CraftResultReply>(parts.room, VILLAGE_MSG.craftResult, (reply) => this.onResult(reply))
    // An answer lost with the connection never comes.
    parts.room.onDrop(() => {
      this.busy = false
    })
  }

  /** Where the next one is ordered: her anvil or the board at her door. */
  setPlace(at: CraftRequest['at']): void {
    this.at = at
  }

  private entryOf({ itemId, level }: ForgeCraft): BagEntry {
    const { doc } = this.parts.store
    const isLocked = doc.progress.level < level && raresOwned(doc, itemId) === 0
    return { itemId, quality: 0, qty: 0, label: '', ...levelLock(isLocked, CRAFT_TEXT.hint) }
  }

  private dealOf({ reis, level }: ForgeCraft): Deal {
    if (this.parts.store.doc.progress.level < level) return { kind: 'locked', level, amount: reis }
    return { kind: 'price', qty: 1, unit: reis }
  }

  private detailsOf({ materials, reis }: ForgeCraft): readonly BagLine[] {
    const { doc } = this.parts.store
    return [
      materials.flatMap(({ itemId, qty }) => {
        const held = countOf(doc.inventory, itemId)
        return [{ icon: itemId }, { text: `${held}/${qty}`, warn: held < qty }]
      }),
      [{ icon: COIN_ICON }, { text: formatReis(reis), warn: doc.wallet.reis < reis }],
      [FORGE_TEXT.arrives],
    ]
  }

  private actionOf(craft: ForgeCraft): BagAction {
    const { doc } = this.parts.store
    switch (craftBlock(doc, craft)) {
      case null:
        return { label: FORGE_TEXT.order, disabled: this.busy, run: (_qty, centre) => this.order(craft, centre) }
      case FORGE_REFUSAL.maxed:
        return { label: CRAFT_TEXT.most(raresOwned(doc, craft.itemId)), disabled: true }
      case FORGE_REFUSAL.level:
        return { label: FORGE_TEXT.level(craft.level), disabled: true, locked: true }
      case FORGE_REFUSAL.notEnoughReis:
        return { label: FORGE_TEXT.lowBalance, disabled: true }
      default:
        return { label: FORGE_TEXT.needMaterial(craftShortOf(doc, craft)!), disabled: true }
    }
  }

  private order({ itemId }: ForgeCraft, centre: ScreenPoint): void {
    const { room, bag, audio } = this.parts
    if (this.busy) return
    this.busy = sendIfOpen(room, VILLAGE_MSG.forgeCraft, { itemId, at: this.at } satisfies CraftRequest)
    if (!this.busy) return
    this.lastCentre = centre
    audio.play(SOUND.tap)
    bag.awaitTrade()
  }

  private onResult({ itemId, at, doc, serverTime, refusal }: CraftResultReply): void {
    const { store, bag, toast, audio } = this.parts
    this.busy = false
    Object.assign(store.doc, doc)
    store.changed()
    if (refusal) {
      bag.tradeRefused()
      bag.refresh()
      audio.play(SOUND.denied)
      toast.show(FORGE_REFUSAL_TEXT[refusal])
      if (refusal === FORGE_REFUSAL.closed) bag.close()
      return
    }
    bag.tradeDone()
    this.pay(forgeCraftOf(itemId)!, at, () => {
      const isToday = brazilMinuteOfDay(serverTime) < VILLAGE_OPEN_MINUTE
      toast.show(CRAFT_TEXT.ordered(isToday), itemId)
    })
  }

  /** Coins and materials go to her fire, or to the board; `done` runs as the last of them gets there. */
  private pay({ reis, materials }: ForgeCraft, at: CraftRequest['at'], done: () => void): void {
    const { bag, flying, audio, target, melt } = this.parts
    const from = this.lastCentre ?? bag.buttonMouth()
    const to = () => target(at) ?? from
    payFee(this.parts, reis, () => target(at), SMELT_FEEL.maxCoinsFlying)
    const flights = materials.map(({ itemId, qty }) => ({ itemId, count: Math.min(FORGE_FEEL.maxMaterialFlying, qty) }))
    let flown = flights.reduce((total, { count }) => total + count, 0)
    const land = () => {
      if (--flown > 0) return
      if (at === 'anvil') melt()
      audio.play(SOUND.anvil)
      done()
    }
    for (const { itemId, count } of flights) flying.fly(itemId, from, to, count, land, MONEY_FLIGHT)
  }
}
