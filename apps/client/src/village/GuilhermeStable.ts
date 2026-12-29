import {
  HORSES,
  HORSE_REFUSAL,
  HORSE_WHISTLE,
  horseBuyBlock,
  horseSheet,
  isHorseId,
  MAP_ID,
  ownsWhistle,
  shopPriceFor,
  STABLE_LINES,
  STABLE_MSG,
  whistleBuyBlock,
  type HorseId,
  type HorseRefusal,
  type StableReply,
  type StableRequest,
} from '@ff2/shared'
import { SOUND } from '../constants/audio'
import { ICONS_KEY } from '../constants/entry'
import { HORSE_LOOK, STABLE_PICTURE, STABLE_TEXT, WHISTLE_TEXT } from '../constants/horses'
import { SHOP_TEXT } from '../constants/shop'
import { STALL_TEXT } from '../constants/village'
import { CharacterSheets } from '../entities/characterSheets'
import { shopFeedback } from '../farm/shopFeedback'
import { onRoomMessage } from '../net/onRoomMessage'
import { sendIfOpen } from '../net/sendIfOpen'
import { buyDeal } from '../ui/bag/perkPrice'
import { levelLock } from '../ui/bag/shopModel'
import type { BagAction, BagEntry, BagPoint, BagView } from '../ui/BagPanel'
import { formatReis } from '../ui/formatReis'
import { iconFrame } from '../ui/icons'
import type { NpcTalk } from './NpcTalk'
import type { StallTrade } from './StallTrade'

export interface GuilhermeStableParts {
  shop: StallTrade['parts']
  talk: NpcTalk
  /** Runs once the player is out of the saddle: a horse is bought, taken and left on foot. */
  offSaddle: (run: () => void) => void
}

const GUILHERME = 'guilherme'

/**
 * Guilherme's horses (#888): each is bought once; one's own are brought out or left with him, for free. The sheet closes on
 * whatever moves a horse, so one sees it come out of the stable or go in, and he has something to say about it.
 */
export class GuilhermeStable {
  private readonly view: BagView
  private pending: { cell?: BagPoint; price: number } | undefined
  private isLoading = false

  constructor(private readonly parts: GuilhermeStableParts) {
    const { room, store } = parts.shop
    this.view = {
      shop: true,
      tabIcon: STABLE_PICTURE.icon,
      title: () => STABLE_TEXT.tab,
      heading: STABLE_TEXT.heading,
      emptyTitle: STABLE_TEXT.empty,
      entries: () => [...HORSES.map(({ id }) => this.horseEntry(id)), this.whistleEntry()],
      nameOf: ({ itemId }) => {
        if (!isHorseId(itemId)) return undefined
        const { kind, name } = horseSheet(itemId)
        return `${kind} ${name}`
      },
      descriptionOf: ({ itemId }) =>
        isHorseId(itemId) ? STABLE_TEXT.speed(horseSheet(itemId).speed).toUpperCase() : STABLE_TEXT.whistle,
      dealOf: ({ itemId }) => buyDeal(store.doc, priceOf(itemId), store.now()),
      detailsOf: ({ itemId }) => this.ownDetails(itemId)?.map((row) => [row]),
      actionOf: ({ itemId }) => (isHorseId(itemId) ? this.horseAction(itemId) : this.whistleAction()),
    }
    onRoomMessage<StableReply>(room, STABLE_MSG.result, (reply) => this.answered(reply))
    // An answer lost with the connection never comes.
    room.onDrop(() => {
      this.pending = undefined
    })
  }

  open(): void {
    void this.load()
    this.parts.shop.bag.open([this.view])
  }

  /** Borrows the horses' sheets for this village visit, once somebody is on the way to see them. */
  async load(): Promise<void> {
    if (this.isLoading) return
    this.isLoading = true
    const { scene, bag } = this.parts.shop
    const sheets = HORSES.map(({ id }) => HORSE_LOOK[id].sheet)
    const release = await CharacterSheets.of(scene)
      .acquire(scene, sheets)
      .catch(() => undefined)
    if (!release) {
      // The next visit to the sheet asks again.
      this.isLoading = false
      return
    }
    if (!scene.scene.isActive()) return release()
    scene.events.once('shutdown', release)
    if (bag.isShowing(this.view)) bag.refresh()
  }

  // --- What the sheet shows ---------------------------------------------------------------------------------------------

  private horseEntry(id: HorseId): BagEntry {
    const { store, scene } = this.parts.shop
    const { sheet } = HORSE_LOOK[id]
    const { frame, scale, icon } = STABLE_PICTURE
    const isLocked = !this.owns(id) && store.doc.progress.level < horseSheet(id).nivel
    return {
      itemId: id,
      quality: 0,
      qty: 0,
      label: '',
      ...levelLock(isLocked, STABLE_TEXT.hint[id]),
      artwork: scene.textures.exists(sheet)
        ? { texture: sheet, frame, scale: scale[id] }
        : { texture: ICONS_KEY, frame: iconFrame(scene, icon) },
    }
  }

  private whistleEntry(): BagEntry {
    const { doc } = this.parts.shop.store
    const isLocked = !ownsWhistle(doc) && doc.progress.level < HORSE_WHISTLE.nivel
    const lock = levelLock(isLocked, STABLE_TEXT.whistleHint)
    return { itemId: HORSE_WHISTLE.itemId, quality: 0, qty: 0, label: '', ...lock }
  }

  private owns(id: HorseId): boolean {
    return this.parts.shop.store.doc.horses.owned.includes(id)
  }

  /** The place of a horse of theirs that is out: undefined in the stable, null under them. */
  private placeOf(id: HorseId) {
    const { out } = this.parts.shop.store.doc.horses
    return out?.horse === id ? out.at : undefined
  }

  /** The receipt's rows about what is already theirs. */
  private ownDetails(itemId: string): readonly string[] | undefined {
    if (!isHorseId(itemId)) return ownsWhistle(this.parts.shop.store.doc) ? WHISTLE_TEXT.use : undefined
    if (!this.owns(itemId)) return undefined
    const { inStable, withYou, waits, speed } = STABLE_TEXT
    const place = this.placeOf(itemId)
    return [speed(horseSheet(itemId).speed), place === undefined ? inStable : place === null ? withYou : waits]
  }

  private horseAction(horse: HorseId): BagAction {
    const { store, bag } = this.parts.shop
    if (!this.owns(horse)) {
      const { nivel, reis } = horseSheet(horse)
      const block = horseBuyBlock(store.doc, horse, store.now())
      // He says himself why that one is not for them yet.
      const explain = () => {
        bag.close()
        this.say(STABLE_LINES.locked)
      }
      return this.buyAction(block, { nivel, reis }, { action: 'buy', horse }, explain)
    }
    const place = this.placeOf(horse)
    const isHere = place === null || place?.mapId === MAP_ID.village
    if (isHere) return { label: STABLE_TEXT.leave, run: () => this.ask({ action: 'leave' }) }
    const label = place ? STABLE_TEXT.call : STABLE_TEXT.take
    return { label, run: () => this.ask({ action: 'take', horse }) }
  }

  private whistleAction(): BagAction {
    const { store, toast } = this.parts.shop
    if (ownsWhistle(store.doc)) return { label: STABLE_TEXT.owned, disabled: true }
    const block = whistleBuyBlock(store.doc, store.now())
    const explain = () => toast.show(SHOP_TEXT.level(HORSE_WHISTLE.nivel))
    return this.buyAction(block, HORSE_WHISTLE, { action: 'buyWhistle' }, explain)
  }

  private buyAction(
    block: HorseRefusal | null,
    { nivel, reis }: { nivel: number; reis: number },
    request: StableRequest,
    onLocked: () => void,
  ): BagAction {
    const { store, bag } = this.parts.shop
    const price = shopPriceFor(store.doc, reis, store.now())
    switch (block) {
      case null:
        return { label: SHOP_TEXT.buy, run: (_qty, cell) => this.ask(request, price, cell) }
      case HORSE_REFUSAL.locked:
        return { label: SHOP_TEXT.level(nivel), locked: true, disabled: true, onDisabled: onLocked }
      case HORSE_REFUSAL.notEnoughMoney: {
        const label = SHOP_TEXT.missing(formatReis(price - store.doc.wallet.reis))
        return { label, disabled: true, onDisabled: () => bag.blinkFooterPrice() }
      }
      default:
        return { label: SHOP_TEXT.full, disabled: true, onDisabled: () => bag.refuseFull() }
    }
  }

  // --- Asking him -------------------------------------------------------------------------------------------------------

  /** What is paid for waits for his answer with the plank held; the rest closes the sheet at once. */
  private ask(request: StableRequest, price = 0, cell?: BagPoint): void {
    if (this.pending) return
    const { room, bag } = this.parts.shop
    this.pending = { price, ...(request.action === 'buyWhistle' && { cell }) }
    if (price > 0) bag.awaitTrade()
    else bag.close()
    const send = () => {
      if (sendIfOpen(room, STABLE_MSG.ask, request)) return
      this.pending = undefined
      bag.tradeRefused()
    }
    if (request.action === 'buyWhistle') send()
    else this.parts.offSaddle(send)
  }

  private answered({ request, doc, refusal }: StableReply): void {
    const { shop } = this.parts
    const { store, bag, hud, audio } = shop
    const { price = 0, cell } = this.pending ?? {}
    this.pending = undefined
    const wasFar = request.action === 'take' && !!this.placeOf(request.horse)
    Object.assign(store.doc, doc)
    if (refusal) {
      store.changed()
      return this.refused(refusal)
    }
    if (request.action === 'buyWhistle') {
      shopFeedback(shop, bag.isShowing(this.view) ? cell : undefined, HORSE_WHISTLE.itemId, price, true)
      store.changed()
      return bag.refresh()
    }
    store.changed()
    if (bag.isShowing(this.view)) bag.close()
    if (request.action === 'buy') {
      hud.showChange(-price)
      audio.play(SOUND.buy)
      this.say([STABLE_LINES.horse[request.horse], STABLE_LINES.bought])
    } else if (request.action === 'leave') this.say(STABLE_LINES.left)
    else this.say(wasFar ? STABLE_LINES.called : STABLE_LINES.horse[request.horse])
  }

  private refused(refusal: HorseRefusal): void {
    const { bag, audio, toast } = this.parts.shop
    bag.tradeRefused()
    audio.play(SOUND.denied)
    if (refusal === HORSE_REFUSAL.stallClosed) {
      bag.close()
      toast.show(STALL_TEXT.closed)
    } else {
      bag.refresh()
      toast.show(STABLE_TEXT.refused)
    }
  }

  private say(lines: string | readonly string[]): void {
    this.parts.talk.say(GUILHERME, lines)
  }
}

const priceOf = (itemId: string): number => (isHorseId(itemId) ? horseSheet(itemId).reis : HORSE_WHISTLE.reis)
