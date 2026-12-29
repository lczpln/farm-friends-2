import {
  ANIMAL_OFFERS,
  COOP_ITEM_ID,
  RACAO_PRICE,
  checkAnimalPurchase,
  type AnimalKind,
  type AnimalRefusal,
  type AnimalResultReply,
  type BuyAnimalRequest,
  FARM_REFUSAL,
  ANIMAL_SOLD_LINE,
  VILLAGE_MSG,
  shopPriceFor,
} from '@ff2/shared'
import { CharacterSheets } from '../entities/characterSheets'
import { SOUND } from '../constants/audio'
import { LOADING_HEN } from '../constants/entry'
import { SHOP_TEXT } from '../constants/shop'
import { STALL_TEXT } from '../constants/village'
import { onRoomMessage } from '../net/onRoomMessage'
import { sendIfOpen } from '../net/sendIfOpen'
import { buyDeal } from '../ui/bag/perkPrice'
import { levelLock } from '../ui/bag/shopModel'
import { formatReis } from '../ui/formatReis'
import type { BagView } from '../ui/BagPanel'
import type { StallTrade } from './StallTrade'
import type { NpcTalk } from './NpcTalk'

const ANIMALS = ['galinha', 'vaca', 'cabra'] as const
const DISPLAY = {
  galinha: {
    name: 'Galinha',
    hint: 'Gosta de milho',
    artwork: { texture: LOADING_HEN.textureKey, frame: 'idle-right 0', scale: 1 },
  },
  vaca: {
    name: 'Vaca',
    hint: 'Adora pastar',
    artwork: { texture: 'personagem_vaca', frame: 'idle-down-right 0', scale: 0.5 },
  },
  cabra: {
    name: 'Cabra',
    hint: 'Escala até a serra',
    artwork: { texture: 'personagem_cabra', frame: 'idle-down-right 0', scale: 0.62 },
  },
} satisfies Record<
  AnimalKind,
  { name: string; hint: string; artwork: { texture: string; frame: string; scale: number } }
>

/** Animals arrive directly in the coop or barn. The server checks space at the instant of purchase. */
export class PatriciaShop {
  private readonly parts: StallTrade['parts']
  private readonly view: BagView
  private pending = false
  private loading = false

  constructor(
    trade: StallTrade,
    private readonly talk: NpcTalk,
  ) {
    this.parts = trade.parts
    const { room, store, scene } = this.parts
    this.view = {
      shop: true,
      tabIcon: 'desbloqueio-galinheiro',
      title: () => 'Animais',
      heading: 'Banca da Patricia',
      emptyTitle: 'Sem animais',
      entries: () => [
        { itemId: COOP_ITEM_ID.racao, quality: 0, qty: 0, label: '' },
        ...ANIMALS.filter((kind) => kind === 'galinha' || scene.textures.exists(DISPLAY[kind].artwork.texture)).map(
          (kind) => ({
            itemId: kind,
            ...levelLock(store.doc.progress.level < ANIMAL_OFFERS[kind].level, DISPLAY[kind].hint),
            qty: 0,
            quality: 0,
            label: '',
            artwork: DISPLAY[kind].artwork,
          }),
        ),
      ],
      nameOf: ({ itemId }) => (itemId === COOP_ITEM_ID.racao ? undefined : DISPLAY[itemId as AnimalKind].name),
      dealOf: ({ itemId }, qty) =>
        itemId === COOP_ITEM_ID.racao
          ? buyDeal(store.doc, RACAO_PRICE, store.now(), qty)
          : buyDeal(store.doc, ANIMAL_OFFERS[itemId as AnimalKind].price, store.now()),
      actionOf: ({ itemId }) => {
        if (itemId === COOP_ITEM_ID.racao) return trade.buy(this.view, itemId)
        const kind = itemId as AnimalKind
        const refusal = checkAnimalPurchase(store.doc, kind, store.now())
        if (refusal) {
          return {
            label: this.refusalText(refusal, kind),
            disabled: true,
            locked: refusal !== FARM_REFUSAL.notEnoughMoney,
            onDisabled: () => this.explain(refusal, kind),
          }
        }
        return {
          label: SHOP_TEXT.buy,
          run: () => {
            if (this.pending) return
            this.pending = sendIfOpen(room, VILLAGE_MSG.buyAnimal, { kind } satisfies BuyAnimalRequest)
            if (this.pending) this.parts.bag.awaitTrade()
          },
        }
      },
      descriptionOf: ({ itemId }) => {
        if (itemId === COOP_ITEM_ID.racao) return 'ALIMENTA A CRIAÇÃO'
        const { barn, coop } = store.doc
        if (itemId !== 'galinha')
          return barn.size ? `BAIAS ${barn.animals.length} DE ${barn.size}` : 'PRECISA DE CELEIRO'
        return coop.size ? `GALINHEIRO ${coop.hens.length} DE ${coop.size}` : 'PRECISA DE GALINHEIRO'
      },
    }
    onRoomMessage<AnimalResultReply>(room, VILLAGE_MSG.animalResult, (reply) => this.result(reply))
  }

  /** Borrow the two exported sheets just for this village visit. The loading hen is already active. */
  async load(): Promise<void> {
    if (this.loading) return
    this.loading = true
    const { scene, bag } = this.parts
    const release = await CharacterSheets.of(scene)
      .acquire(scene, [DISPLAY.vaca.artwork.texture, DISPLAY.cabra.artwork.texture])
      .catch(() => undefined)
    this.loading = false
    if (!release) return
    if (!scene.scene.isActive()) return release()
    scene.events.once('shutdown', release)
    if (bag.isShowing(this.view)) bag.refresh()
  }

  open() {
    // A failed download must not turn a sale into a placeholder sprite. Retry on the next visit.
    if (
      !this.parts.scene.textures.exists(DISPLAY.vaca.artwork.texture) ||
      !this.parts.scene.textures.exists(DISPLAY.cabra.artwork.texture)
    )
      void this.load()
    this.parts.bag.open([this.view])
  }

  private priceOf(kind: AnimalKind): number {
    const { store } = this.parts
    return shopPriceFor(store.doc, ANIMAL_OFFERS[kind].price, store.now())
  }

  private refusalText(refusal: AnimalRefusal, kind: AnimalKind): string {
    switch (refusal) {
      case FARM_REFUSAL.locked:
        return SHOP_TEXT.level(ANIMAL_OFFERS[kind].level)
      case 'no-stall':
        return this.parts.store.doc.barn.size ? 'Celeiro cheio' : 'Construa o celeiro'
      case 'no-coop':
        return 'Construa o galinheiro'
      case 'coop-full':
        return 'Galinheiro cheio'
      case FARM_REFUSAL.stallClosed:
        return STALL_TEXT.closed
      case FARM_REFUSAL.notEnoughMoney:
        return SHOP_TEXT.missing(formatReis(this.priceOf(kind) - this.parts.store.doc.wallet.reis))
    }
  }

  private explain(refusal: AnimalRefusal, kind: AnimalKind) {
    const { bag, store, toast } = this.parts
    if (refusal === FARM_REFUSAL.notEnoughMoney) bag.blinkFooterPrice()
    if (refusal === 'no-stall')
      toast.show(store.doc.barn.size ? 'Seu celeiro está cheio' : 'Você ainda não tem celeiro')
    else if (refusal === 'no-coop') toast.show('Você ainda não tem galinheiro')
    else if (refusal === 'coop-full') toast.show('Seu galinheiro está cheio')
    else toast.show(this.refusalText(refusal, kind))
  }

  private result({ doc, refusal, kind }: AnimalResultReply) {
    const { bag, store, hud, audio } = this.parts
    this.pending = false
    Object.assign(store.doc, doc)
    store.changed()
    if (!refusal) hud.showChange(-this.priceOf(kind))
    if (!bag.isShowing(this.view)) return
    if (refusal) {
      bag.tradeRefused()
      audio.play(SOUND.denied)
      if (refusal === FARM_REFUSAL.stallClosed) bag.close()
      else bag.refresh()
      this.explain(refusal, kind)
      return
    }
    bag.close()
    hud.pulseCoin()
    audio.play(SOUND.buy)
    this.talk.say('patricia', ANIMAL_SOLD_LINE[kind])
  }
}
