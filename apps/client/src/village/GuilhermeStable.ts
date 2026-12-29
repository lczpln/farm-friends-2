import {
  HORSES,
  HORSE_REFUSAL,
  HORSE_WHISTLE,
  HORSESHOE_SWAP,
  countOf,
  horseBuyBlock,
  horseshoeBlock,
  horseSheet,
  isHorseId,
  MAP_ID,
  RARE_ID,
  raresOwned,
  ownsWhistle,
  shopPriceFor,
  STABLE_LINES,
  STABLE_MSG,
  whistleBuyBlock,
  type HorseId,
  type HorseRefusal,
  type StableAction,
  type StableReply,
  type StableRequest,
} from '@ff2/shared'
import { SOUND } from '../constants/audio'
import { HORSE_LOOK, HORSESHOE_SHOW, STABLE_PICTURE, STABLE_TEXT, WHISTLE_TEXT } from '../constants/horses'
import { SHOP_TEXT } from '../constants/shop'
import { MONEY_FLIGHT } from '../constants/ui'
import { STALL_TEXT } from '../constants/village'
import { CharacterSheets } from '../entities/characterSheets'
import { shopFeedback } from '../farm/shopFeedback'
import { onRoomMessage } from '../net/onRoomMessage'
import { sendIfOpen } from '../net/sendIfOpen'
import { buyDeal } from '../ui/bag/perkPrice'
import { levelLock } from '../ui/bag/shopModel'
import type { BagAction, BagEntry, BagLine, BagPoint, BagView } from '../ui/BagPanel'
import { formatReis } from '../ui/formatReis'
import type { FlyingIcons, ScreenPoint } from '../ui/kit/FlyingIcons'
import type { NpcTalk } from './NpcTalk'
import type { StallTrade } from './StallTrade'

export interface GuilhermeStableParts {
  shop: StallTrade['parts']
  talk: NpcTalk
  flying: FlyingIcons
  /** His head on the screen. */
  head: () => ScreenPoint | undefined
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
      tabIcon: STABLE_PICTURE.tabIcon,
      title: () => STABLE_TEXT.tab,
      heading: STABLE_TEXT.heading,
      emptyTitle: STABLE_TEXT.empty,
      entries: () => [...HORSES.map(({ id }) => this.horseEntry(id)), this.whistleEntry(), HORSESHOE_ENTRY],
      nameOf: ({ itemId }) => {
        if (!isHorseId(itemId)) return undefined
        const { kind, name } = horseSheet(itemId)
        return `${kind} ${name}`
      },
      descriptionOf: ({ itemId }) => {
        if (isHorseshoe(itemId)) return STABLE_TEXT.horseshoe.use
        return isHorseId(itemId) ? STABLE_TEXT.speed(horseSheet(itemId).speed).toUpperCase() : STABLE_TEXT.whistle
      },
      dealOf: ({ itemId }) =>
        isHorseshoe(itemId)
          ? { kind: 'note', words: STABLE_TEXT.horseshoe.use }
          : buyDeal(store.doc, priceOf(itemId), store.now()),
      detailsOf: ({ itemId }) =>
        isHorseshoe(itemId) ? this.horseshoeDetails() : this.ownDetails(itemId)?.map((row) => [row]),
      actionOf: ({ itemId }) => {
        if (isHorseshoe(itemId)) return this.horseshoeAction()
        return isHorseId(itemId) ? this.horseAction(itemId) : this.whistleAction()
      },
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
    const isLocked = !this.owns(id) && store.doc.progress.level < horseSheet(id).nivel
    return {
      itemId: id,
      quality: 0,
      qty: 0,
      label: '',
      ...levelLock(isLocked, STABLE_TEXT.hint[id]),
      // Its head stands in until its sheet is loaded.
      ...(scene.textures.exists(sheet) && { preview: { texture: sheet, frame: STABLE_PICTURE.frame } }),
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

  private horseshoeDetails(): readonly BagLine[] {
    const { itemId, quality, qty } = HORSESHOE_SWAP
    const held = countOf(this.parts.shop.store.doc.inventory, itemId, quality)
    return [[{ icon: itemId }, { text: `${held}/${qty}`, warn: held < qty }], [STABLE_TEXT.horseshoe.stars(quality)]]
  }

  private horseshoeAction(): BagAction {
    const { store, bag } = this.parts.shop
    const { swap, needsHorse, most, missing } = STABLE_TEXT.horseshoe
    switch (horseshoeBlock(store.doc)) {
      case null:
        return { label: swap, run: (_qty, cell) => this.ask({ action: 'swapHorseshoe' }, 0, cell) }
      case HORSE_REFUSAL.needsHorse:
        return { label: needsHorse, locked: true, disabled: true }
      case HORSE_REFUSAL.horseshoeMost:
        return { label: most(raresOwned(store.doc, RARE_ID.horseshoe)), disabled: true }
      case HORSE_REFUSAL.notEnoughCarrots:
        return { label: missing, disabled: true }
      default:
        return { label: SHOP_TEXT.full, disabled: true, onDisabled: () => bag.refuseFull() }
    }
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
    const goesToBag = GOES_TO_BAG.has(request.action)
    this.pending = { price, ...(goesToBag && { cell }) }
    if (price > 0 || goesToBag) bag.awaitTrade()
    else bag.close()
    const send = () => {
      if (sendIfOpen(room, STABLE_MSG.ask, request)) return
      this.pending = undefined
      bag.tradeRefused()
    }
    if (goesToBag) send()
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
    if (request.action === 'swapHorseshoe') return this.showSwap(cell)
    if (bag.isShowing(this.view)) bag.close()
    if (request.action === 'buy') {
      hud.showChange(-price)
      audio.play(SOUND.buy)
      this.say([STABLE_LINES.horse[request.horse], STABLE_LINES.bought])
    } else if (request.action === 'leave') this.say(STABLE_LINES.left)
    else this.say(wasFar ? STABLE_LINES.called : STABLE_LINES.horse[request.horse])
  }

  /** The carrots go to him, and the horseshoe comes back to the Bolsa. */
  private showSwap(cell: BagPoint | undefined): void {
    const { shop, flying, head } = this.parts
    const { bag, audio, toast } = shop
    bag.tradeDone()
    bag.refresh()
    const him = () => head() ?? bag.buttonMouth()
    let flown: number = HORSESHOE_SHOW.carrots
    const land = () => {
      if (--flown > 0) return
      audio.play(SOUND.anvil)
      flying.fly(
        RARE_ID.horseshoe,
        him(),
        () => bag.buttonMouth(),
        1,
        () => {
          bag.pulseButton()
          audio.play(SOUND.buy)
          toast.show(STABLE_TEXT.horseshoe.taken, RARE_ID.horseshoe)
        },
        MONEY_FLIGHT,
      )
    }
    flying.fly(HORSESHOE_SWAP.itemId, cell ?? bag.buttonMouth(), him, HORSESHOE_SHOW.carrots, land, MONEY_FLIGHT)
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

const isHorseshoe = (itemId: string): boolean => itemId === RARE_ID.horseshoe
const HORSESHOE_ENTRY: BagEntry = { itemId: RARE_ID.horseshoe, quality: 0, qty: 0, label: '' }
/** What is handed over the counter: it flies to the Bolsa from its cell. The rest closes the sheet. */
const GOES_TO_BAG: ReadonlySet<StableAction> = new Set(['buyWhistle', 'swapHorseshoe'])

const priceOf = (itemId: string): number => (isHorseId(itemId) ? horseSheet(itemId).reis : HORSE_WHISTLE.reis)
