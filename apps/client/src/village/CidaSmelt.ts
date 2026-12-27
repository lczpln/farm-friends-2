import type { Room } from '@colyseus/sdk'
import {
  BAR_OF_ORE,
  FORGE_REFUSAL,
  MINE_REROLL_HOUR,
  SMELT,
  VILLAGE_MSG,
  barsAffordable,
  barsFromOre,
  brazilMinuteOfDay,
  isSmeltableOre,
  countOf,
  smeltPrice,
  type SmeltPlace,
  type SmeltRequest,
  type SmeltResultReply,
} from '@ff2/shared'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { SMELT_FEEL, SMELT_ICON, SMELT_REFUSAL_TEXT, SMELT_TEXT, oreOrder } from '../constants/forge'
import { COIN_ICON, MONEY_FLIGHT } from '../constants/ui'
import { onRoomMessage } from '../net/onRoomMessage'
import { sendIfOpen } from '../net/sendIfOpen'
import type { PlayerStore } from '../state/PlayerStore'
import type { BagEntry, BagPanel, BagView } from '../ui/BagPanel'
import type { FarmHud } from '../ui/FarmHud'
import type { Deal } from '../ui/bag/footerDeal'
import { formatReis } from '../ui/formatReis'
import type { FlyingIcons, ScreenPoint } from '../ui/kit/FlyingIcons'
import type { Toast } from '../ui/kit/Toast'

export interface CidaSmeltParts {
  scene: Phaser.Scene
  room: Room
  store: PlayerStore
  hud: FarmHud
  bag: BagPanel
  toast: Toast
  audio: GameAudio
  flying: FlyingIcons
  /** Where the ore goes: the forge's fire by day, the board at her door at night. */
  target: (at: SmeltPlace['kind']) => ScreenPoint | undefined
  /** The forge's fire flares as the ore goes in. */
  melt: () => void
}

/**
 * Select a quantity of bars on Fundir, starting at the most that can be made from the chosen ore. On the
 * room's yes her fee and the ore fly into the fire (or onto the board at night), the fire flares, the bellows
 * then the anvil sound, and a toast says when the bars come (05:00, the farm's tick hands them over).
 */
export class CidaSmelt {
  readonly view: BagView
  /** At her anvil by day, or on the board at her door. */
  private at: SmeltPlace['kind'] = 'anvil'
  private busy = false
  private lastCentre: ScreenPoint | undefined

  constructor(private readonly parts: CidaSmeltParts) {
    this.view = {
      shop: true,
      heading: SMELT_TEXT.heading,
      tabIcon: SMELT_ICON,
      title: () => SMELT_TEXT.tab,
      emptyTitle: SMELT_TEXT.emptyTitle,
      emptyIcon: SMELT_ICON,
      entries: () => this.entries(),
      dealOf: (entry) => this.dealOf(entry),
      detailsOf: (entry, qty) => {
        const bars = Math.max(1, qty)
        const ore = bars * SMELT.oresPerBar
        const price = smeltPrice(entry.itemId, bars)
        return [
          [
            { text: String(ore), warn: ore > entry.qty },
            { icon: entry.itemId },
            '→',
            String(bars),
            { icon: BAR_OF_ORE[entry.itemId]! },
          ],
          [{ text: formatReis(price), warn: price > parts.store.doc.wallet.reis }, { icon: COIN_ICON }],
          [SMELT_TEXT.ready],
        ]
      },
      actionOf: (entry) => {
        const doc = parts.store.doc
        if (barsFromOre(doc, entry.itemId) === 0) {
          const waiting = doc.forge.smelts.some((order) => order.itemId === BAR_OF_ORE[entry.itemId])
          return { label: waiting ? SMELT_TEXT.working : SMELT_TEXT.notEnough, disabled: true }
        }
        const max = barsAffordable(doc, entry.itemId)
        if (max === 0) return { label: SMELT_TEXT.lowBalance, disabled: true }
        return {
          label: SMELT_TEXT.tab,
          max,
          startMax: true,
          run: (qty, centre) => this.smelt(entry, qty, centre),
        }
      },
    }
    onRoomMessage<SmeltResultReply>(parts.room, VILLAGE_MSG.smeltResult, (reply) => this.onResult(reply))
  }

  /** Where the next ore is left: her anvil (Ferramentas) or the board (#171). */
  setPlace(at: SmeltPlace['kind']): void {
    this.at = at
  }

  private entries(): BagEntry[] {
    const doc = this.parts.store.doc
    return Object.keys(BAR_OF_ORE)
      .map((itemId) => ({ itemId, qty: countOf(doc.inventory, itemId) }))
      .sort((a, b) => oreOrder(a.itemId) - oreOrder(b.itemId))
      .map(({ itemId, qty }) => ({ itemId, quality: 0, qty, label: String(qty), dimmed: qty < SMELT.oresPerBar }))
  }

  /** "6 DÃO 3 BARRAS" (an odd ore left out), or "FALTA UM" for a single ore. */
  private dealOf(entry: BagEntry): Deal {
    const bars = Math.floor(entry.qty / SMELT.oresPerBar)
    if (bars === 0) return { kind: 'note', words: SMELT_TEXT.oneShort }
    return {
      kind: 'makes',
      give: bars * SMELT.oresPerBar,
      get: bars,
      words: bars === 1 ? SMELT_TEXT.bar : SMELT_TEXT.bars,
    }
  }

  private smelt(entry: BagEntry, bars: number, centre: ScreenPoint): void {
    const { audio, toast, room, bag } = this.parts
    if (this.busy || !isSmeltableOre(entry.itemId)) return
    if (bars < 1) {
      bag.blinkFooterPrice()
      audio.play(SOUND.denied)
      toast.show(SMELT_TEXT.oneShortToast, entry.itemId)
      return
    }
    this.lastCentre = centre
    audio.play(SOUND.tap)
    this.busy = sendIfOpen(room, VILLAGE_MSG.forgeSmelt, {
      ore: entry.itemId,
      bars,
      at: this.at,
    } satisfies SmeltRequest)
    if (this.busy) bag.awaitTrade()
  }

  private onResult(reply: SmeltResultReply): void {
    const { store, hud, bag, toast, audio } = this.parts
    this.busy = false
    Object.assign(store.doc, reply.doc)
    store.changed()
    if (reply.refusal) {
      bag.tradeRefused()
      bag.refresh()
      audio.play(SOUND.denied)
      toast.show(SMELT_REFUSAL_TEXT[reply.refusal] ?? SMELT_TEXT.oneShortToast)
      if (reply.refusal === FORGE_REFUSAL.closed) bag.close()
      return
    }
    hud.showChange(-smeltPrice(reply.ore, reply.bars))
    hud.pulseCoin()
    bag.tradeDone()
    this.payFee(reply)
    this.flyIntoFire(reply)
  }

  /** Her fee leaves the balance for the fire, or for the board at night. */
  private payFee(reply: SmeltResultReply): void {
    const { flying, audio, hud } = this.parts
    const from = hud.coinCentre()
    const to = () => this.parts.target(reply.at) ?? from
    const coins = Math.min(SMELT_FEEL.maxCoinsFlying, reply.bars)
    flying.fly(COIN_ICON, from, to, coins, () => audio.playInRow(SOUND.coin), MONEY_FLIGHT)
  }

  /** The ore arcs from its slot into the fire; when the last lands the fire flares, the bellows, then the anvil. */
  private flyIntoFire(reply: SmeltResultReply): void {
    const { flying, audio, scene, toast } = this.parts
    const from = this.lastCentre ?? this.parts.bag.buttonMouth()
    const to = () => this.parts.target(reply.at) ?? from
    const count = Math.min(SMELT_FEEL.maxOresFlying, reply.bars * SMELT.oresPerBar)
    let landed = 0
    flying.fly(reply.ore, from, to, count, () => {
      landed++
      if (landed < count) return
      if (reply.at === 'anvil') this.parts.melt()
      audio.play(SOUND.bellows)
      scene.time.delayedCall(SMELT_FEEL.anvilAfterMs, () => audio.play(SOUND.anvil))
      toast.show(this.readyText(reply.serverTime), BAR_OF_ORE[reply.ore])
    })
  }

  /** Left before 05:00 the bars come that same morning; else the next. */
  private readyText(now: number): string {
    return brazilMinuteOfDay(now) < MINE_REROLL_HOUR * 60 ? SMELT_TEXT.readyToday : SMELT_TEXT.readyTomorrow
  }
}
