import type { Room } from '@colyseus/sdk'
import {
  FORGE_REFUSAL,
  MACHINES,
  MACHINE_IDS,
  type MachineId,
  type RecipeResultReply,
  type BuyRecipeRequest,
  countOf,
  FORGE_TOOLS,
  VILLAGE_MSG,
  forgeShortfall,
  nextForgeTier,
  openForgeOrder,
  parcelDay,
  type ForgeRequestKind,
  type ForgeResultReply,
  type ForgeTier,
  type ForgeTool,
  type ForgeUpgradeRequest,
} from '@ff2/shared'
import Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { TOOL_HINT } from '../constants/shop'
import { levelLock } from '../ui/bag/shopModel'
import { SOUND } from '../constants/audio'
import { FORGE_FEEL, FORGE_ICON, FORGE_REFUSAL_TEXT, FORGE_TEXT } from '../constants/forge'
import { COIN_ICON, FEEL, MONEY_FLIGHT } from '../constants/ui'
import { toolTierIcon } from '../constants/wilds'
import { onRoomMessage } from '../net/onRoomMessage'
import { sendIfOpen } from '../net/sendIfOpen'
import type { PlayerStore } from '../state/PlayerStore'
import type { BagAction, BagLine, BagEntry, BagPanel, BagView } from '../ui/BagPanel'
import type { Deal } from '../ui/bag/footerDeal'
import { formatReis } from '../ui/formatReis'
import type { FlyingIcons, ScreenPoint } from '../ui/kit/FlyingIcons'
import type { Toast } from '../ui/kit/Toast'
import { CidaCrafts } from './CidaCrafts'
import { CidaSmelt, type CidaSmeltParts } from './CidaSmelt'
import type { FarmHud } from '../ui/FarmHud'

export interface CidaForgeParts {
  scene: Phaser.Scene
  room: Room
  store: PlayerStore
  hud: FarmHud
  bag: BagPanel
  toast: Toast
  audio: GameAudio
  flying: FlyingIcons
  /** Dona Cida's head on the screen (where the coins and metal go, and the new tool comes from). */
  cidaHead: () => ScreenPoint | undefined
  /** Dona Cida's figure: it squashes on each hammer beat. */
  cidaSprite: () => Phaser.GameObjects.Sprite | undefined
  /** One hammer beat on the forja piece (hop, sparks, fire). */
  beat: () => void
  /** The view glides so she stands above the Bolsa and its paper (the forge's show plays on her)... */
  frameCida: () => void
  /** ...and back to the farmer when the Forja closes. */
  unframe: () => void
  /** The board at her door on the screen (#171): an order's coins and metal go there. */
  boardOnScreen: () => ScreenPoint | undefined
  /** The view glides so the board stands above the Bolsa, like her for Forjar. */
  frameBoard: () => void
  /** The forge's fire on the screen (#173): smelted ore goes there by day. */
  fireOnScreen: () => ScreenPoint | undefined
  /** The fire flares as ore goes in. */
  melt: () => void
}

/** The selected tool's next tier and its costs share the same sheet as smelting. */
export class CidaForge {
  private readonly recipes: BagView
  private readonly orderView: BagView
  private lastCentre?: ScreenPoint
  private readonly view: BagView
  /** The 'Fundir' tab beside 'Forja' (#173). */
  private readonly smelt: CidaSmelt
  private readonly crafts: CidaCrafts
  private readonly toolOfIcon = new Map<string, ForgeTool>()
  private busy = false
  /** Paid and on the anvil, until it lands in the Bolsa. */
  private forging?: { tool: ForgeTool; tier: ForgeTier }
  private framed = false
  /** Forjar beside her by day, or Encomendar on the board at her door (#171). */
  private kind: ForgeRequestKind = 'upgrade'

  constructor(private readonly parts: CidaForgeParts) {
    const { scene, room } = parts
    this.recipes = this.recipeView()
    this.view = this.forgeView(false)
    this.orderView = this.forgeView(true)
    const atForge: CidaSmeltParts = {
      ...parts,
      target: (at) => (at === 'board' ? parts.boardOnScreen() : parts.fireOnScreen()),
    }
    this.smelt = new CidaSmelt(atForge)
    this.crafts = new CidaCrafts(atForge)
    onRoomMessage<RecipeResultReply>(room, VILLAGE_MSG.recipeResult, (reply) => this.onRecipe(reply))
    onRoomMessage<ForgeResultReply>(room, VILLAGE_MSG.forgeResult, (reply) => this.onResult(reply))
    const watch = () => {
      if (
        !this.framed ||
        parts.bag.isShowing(this.view) ||
        parts.bag.isShowing(this.orderView) ||
        parts.bag.isShowing(this.recipes) ||
        parts.bag.isShowing(this.smelt.view) ||
        parts.bag.isShowing(this.crafts.view)
      )
        return
      this.framed = false
      parts.unframe()
    }
    scene.events.on(Phaser.Scenes.Events.UPDATE, watch)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, watch))
  }

  private recipeView(): BagView {
    const { store } = this.parts
    return {
      shop: true,
      heading: 'Máquinas da bancada',
      tabIcon: 'receita',
      title: () => 'Receitas',
      emptyTitle: 'Receitas',
      entries: () =>
        MACHINE_IDS.map((itemId) => ({
          itemId,
          qty: 0,
          quality: 0,
          label: '',
          ...levelLock(
            store.doc.progress.level < MACHINES[itemId].nivel,
            itemId === 'moedor' ? 'Prepara ração' : 'Transforma o leite',
          ),
        })),
      dealOf: (entry) => ({ kind: 'price', qty: 1, unit: MACHINES[entry.itemId as MachineId].reis }),
      detailsOf: (entry) => {
        const { nivel, reis } = MACHINES[entry.itemId as MachineId]
        return [
          ['Nível ' + nivel],
          [
            {
              text: formatReis(reis),
              warn: !store.doc.recipes.includes(entry.itemId as MachineId) && store.doc.wallet.reis < reis,
            },
            { icon: COIN_ICON },
          ],
        ]
      },
      actionOf: (entry) => {
        const machine = entry.itemId as MachineId
        const { nivel, reis } = MACHINES[machine]
        if (store.doc.progress.level < nivel) return { label: FORGE_TEXT.level(nivel), locked: true, disabled: true }
        if (store.doc.recipes.includes(machine)) return { label: 'Aprendida', disabled: true }
        if (store.doc.wallet.reis < reis) return { label: FORGE_TEXT.lowBalance, disabled: true }
        return {
          label: 'Comprar',
          disabled: this.busy,
          run: (_, centre) => {
            const { room, audio, bag } = this.parts
            if (this.busy || !sendIfOpen(room, VILLAGE_MSG.comprarReceita, { machine } satisfies BuyRecipeRequest))
              return
            this.busy = true
            this.lastCentre = centre
            audio.play(SOUND.tap)
            bag.awaitTrade()
          },
        }
      },
    }
  }

  private onRecipe(reply: RecipeResultReply) {
    const { store, bag, toast, audio, hud, flying } = this.parts
    Object.assign(store.doc, reply.doc)
    store.changed()
    this.busy = false
    if (reply.refusal) {
      bag.tradeRefused()
      bag.refresh()
      audio.play(SOUND.denied)
      toast.show(FORGE_REFUSAL_TEXT[reply.refusal] ?? FORGE_TEXT.closed)
      if (reply.refusal === FORGE_REFUSAL.closed) bag.close()
      return
    }
    bag.tradeDone()
    const { reis, name } = MACHINES[reply.machine]
    const from = hud.coinCentre()
    hud.showChange(-reis)
    hud.pulseCoin()
    const cell = this.lastCentre ?? bag.buttonCentre()
    const finish = () => {
      hud.pulseLevel()
      toast.show(name + ': receita aprendida', 'receita')
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      finish()
      return
    }
    const head = () => {
      const p = this.parts.cidaHead()
      return p && p.y > 0 && (!bag.isOpen || p.y < bag.tabsTop) ? p : cell
    }
    this.pay({ reis }, { reis: from, material: cell }, head, () =>
      flying.fly('receita', head(), () => hud.medalCentre(), 1, finish, MONEY_FLIGHT),
    )
  }

  private forgeView(order: boolean): BagView {
    return {
      shop: true,
      heading: FORGE_TEXT.heading,
      tabIcon: FORGE_ICON,
      title: () => (order ? FORGE_TEXT.orderTab : FORGE_TEXT.tab),
      emptyTitle: FORGE_TEXT.tab,
      entries: () => FORGE_TOOLS.map((tool) => this.entryOf(tool)),
      nameOf: (entry) => {
        const tool = this.toolOfIcon.get(entry.itemId)
        return tool ? FORGE_TEXT.toolAt(tool, this.shownTier(tool)) : undefined
      },
      dealOf: (entry) => this.dealOf(entry),
      detailsOf: (entry) => this.detailsOf(entry),
      actionOf: (entry) => this.actionOf(entry),
    }
  }

  /** The tier a tool goes to next; while she hammers it is still the one being made. */
  private nextTier(tool: ForgeTool): ForgeTier | undefined {
    return this.forging?.tool === tool ? this.forging.tier : nextForgeTier(this.parts.store.doc, tool)
  }

  private detailsOf(entry: BagEntry): readonly BagLine[] {
    const tool = this.toolOfIcon.get(entry.itemId)
    const doc = this.parts.store.doc
    if (!tool) return []
    const order = openForgeOrder(doc, tool)
    if (order && order.day < parcelDay(this.parts.store.now())) return [[FORGE_TEXT.collect]]
    const tier = this.nextTier(tool)
    if (!tier) return [[FORGE_TEXT.maxed]]
    // Already paid while she hammers or it is on its way: what is left is never short.
    const paid = !!order || this.forging?.tool === tool
    const have = countOf(doc.inventory, tier.material.itemId)
    return [
      [
        { icon: tier.material.itemId },
        {
          text: order ? String(tier.material.qty) : have + '/' + tier.material.qty,
          warn: !paid && have < tier.material.qty,
        },
      ],
      [{ icon: COIN_ICON }, { text: formatReis(tier.reis), warn: !paid && doc.wallet.reis < tier.reis }],
      ...(order || this.kind === 'order' ? [[FORGE_TEXT.arrives]] : []),
    ]
  }

  private actionOf(entry: BagEntry): BagAction | undefined {
    const tool = this.toolOfIcon.get(entry.itemId)
    const doc = this.parts.store.doc
    if (!tool) return
    if (openForgeOrder(doc, tool)) return { label: FORGE_TEXT.ordered, disabled: true }
    const tier = this.nextTier(tool)
    if (this.forging?.tool === tool) return { label: FORGE_TEXT.forging, disabled: true }
    if (!tier) return { label: FORGE_TEXT.maxed, disabled: true }
    if (doc.progress.level < tier.level) return { label: FORGE_TEXT.level(tier.level), disabled: true, locked: true }
    const short = forgeShortfall(doc, tool)
    if (short.reis) return { label: FORGE_TEXT.lowBalance, disabled: true }
    if (short.material) return { label: FORGE_TEXT.needMaterial(tier.material.itemId), disabled: true }
    return {
      label: this.kind === 'order' ? FORGE_TEXT.order : FORGE_TEXT.forge,
      disabled: this.busy,
      run: (_, centre) => this.forge(tool, centre),
    }
  }

  /**
   * Opens the Forja tab (and Fundir beside it, #173): from her bubble to forge now, or from the board at her door to
   * order for the next 05:00 (#171).
   */
  open(kind: ForgeRequestKind = 'upgrade'): void {
    this.kind = kind
    const place = kind === 'order' ? 'board' : 'anvil'
    this.smelt.setPlace(place)
    this.crafts.setPlace(place)
    const made = [this.smelt.view, this.crafts.view]
    this.parts.bag.open(kind === 'order' ? [this.orderView, ...made] : [this.view, ...made, this.recipes])
    this.framed = true
    if (kind === 'order') this.parts.frameBoard()
    else this.parts.frameCida()
  }

  buttonCentre(): ScreenPoint | undefined {
    const { bag } = this.parts
    return bag.isShowing(this.view) || bag.isShowing(this.orderView) ? (bag.actionCentre() ?? undefined) : undefined
  }

  /** The tier a tool's slot shows: the next one, or the last once it is there. */
  private shownTier(tool: ForgeTool): number {
    const doc = this.parts.store.doc
    const current = doc.tools.tiers[tool] ?? 0
    if (this.forging?.tool === tool) return current
    return this.nextTier(tool) ? current + 1 : current
  }

  /** The footer's receipt: the next tier's réis, locked behind its Nível, or a note once the tool is at the top. */
  private dealOf(entry: BagEntry): Deal {
    const tool = this.toolOfIcon.get(entry.itemId)
    const doc = this.parts.store.doc
    const tier = tool ? this.nextTier(tool) : undefined
    if (tool && openForgeOrder(doc, tool)) return { kind: 'note', words: FORGE_TEXT.orderedNote }
    if (!tier) return { kind: 'note', words: FORGE_TEXT.maxedNote }
    if (doc.progress.level < tier.level) return { kind: 'locked', level: tier.level, amount: tier.reis }
    return { kind: 'price', qty: 1, unit: tier.reis }
  }

  private entryOf(tool: ForgeTool): BagEntry {
    const doc = this.parts.store.doc
    const tier = this.nextTier(tool)
    const itemId = toolTierIcon(tool, this.shownTier(tool))
    this.toolOfIcon.set(itemId, tool)
    return {
      itemId,
      quality: 0,
      qty: 0,
      label: '',
      ...levelLock(!!tier && doc.progress.level < tier.level && !openForgeOrder(doc, tool), TOOL_HINT[tool]),
    }
  }

  private forge(tool: ForgeTool, centre: ScreenPoint): void {
    const { room, bag, audio } = this.parts
    if (this.busy) return
    const message = this.kind === 'order' ? VILLAGE_MSG.forgeOrder : VILLAGE_MSG.forgeUpgrade
    if (!sendIfOpen(room, message, { tool } satisfies ForgeUpgradeRequest)) return
    this.busy = true
    this.lastCentre = centre
    audio.play(SOUND.tap)
    bag.awaitTrade()
  }

  private onResult(reply: ForgeResultReply): void {
    const { store, bag, toast, audio } = this.parts
    // Read costs before the new tier replaces the old one.
    const before = nextForgeTier(store.doc, reply.tool)
    const from = { reis: this.parts.hud.coinCentre(), material: this.lastCentre ?? bag.buttonCentre() }
    Object.assign(store.doc, reply.doc)
    store.changed()
    if (reply.refusal) {
      this.busy = false
      bag.tradeRefused()
      bag.refresh()
      audio.play(SOUND.denied)
      toast.show(FORGE_REFUSAL_TEXT[reply.refusal] ?? FORGE_TEXT.closed)
      if (reply.refusal === FORGE_REFUSAL.closed) bag.close()
      return
    }
    this.parts.hud.showChange(-(before?.reis ?? 0))
    this.parts.hud.pulseCoin()
    if (reply.kind === 'order') {
      this.payTheBoard(reply.tool, before, from)
      return
    }
    // The plank says so until the new tool lands in the Bolsa.
    this.forging = before && { tool: reply.tool, tier: before }
    bag.tradeGoesOn(FORGE_TEXT.forging)
    this.payThenHammer(reply.tool, reply.tier, before, from)
  }

  /** An order (#171): coins and metal arc to the board at her door; the receipt says when it comes. */
  private payTheBoard(
    tool: ForgeTool,
    paid: ReturnType<typeof nextForgeTier>,
    from: { reis: ScreenPoint; material: ScreenPoint },
  ): void {
    const { bag, toast, audio, store } = this.parts
    const board = () => this.parts.boardOnScreen() ?? from.reis
    this.busy = false
    bag.tradeDone()
    const tier = openForgeOrder(store.doc, tool)?.tier ?? 0
    this.pay(paid, from, board, () => {
      audio.play(SOUND.buy)
      toast.show(FORGE_TEXT.orderedToast(tool, tier), toolTierIcon(tool, tier))
    })
  }

  /** Coins and metal arc to Dona Cida; when the last lands she hammers, then the new tool flies into the Bolsa. */
  private payThenHammer(
    tool: ForgeTool,
    tier: number,
    paid: ReturnType<typeof nextForgeTier>,
    from: { reis: ScreenPoint; material: ScreenPoint },
  ): void {
    const head = () => this.parts.cidaHead() ?? from.reis
    this.pay(paid, from, head, () => this.hammer(tool, tier))
  }

  /** The tier's coins and metal fly from the HUD and slot to `to`; `done` runs once the last of both has landed. */
  private pay(
    paid: { reis: number; material?: { itemId: string; qty: number } } | undefined,
    from: { reis: ScreenPoint; material: ScreenPoint },
    to: () => ScreenPoint,
    done: () => void,
  ): void {
    const { flying, audio } = this.parts
    const coins = Math.min(FEEL.maxCoinsFlying, Math.max(1, Math.round((paid?.reis ?? 0) / 1_000)))
    const units = Math.min(FORGE_FEEL.maxMaterialFlying, paid?.material?.qty ?? 0)
    let waiting = 2
    const landed = () => {
      waiting--
      if (waiting === 0) done()
    }
    let coinsIn = 0
    flying.fly(
      COIN_ICON,
      from.reis,
      to,
      coins,
      () => {
        coinsIn++
        audio.playInRow(SOUND.coin)
        if (coinsIn === coins) landed()
      },
      MONEY_FLIGHT,
    )
    if (!paid?.material || units === 0) return landed()
    let unitsIn = 0
    flying.fly(
      paid.material.itemId,
      from.material,
      to,
      units,
      () => {
        unitsIn++
        if (unitsIn === units) landed()
      },
      MONEY_FLIGHT,
    )
  }

  /** Three beats on the anvil (her figure squashes on each), then the tool flies out to the Bolsa with a toast. */
  private hammer(tool: ForgeTool, tier: number): void {
    const { scene, audio, flying, bag, toast } = this.parts
    const { beats, beatMs, beatSquash } = FORGE_FEEL
    for (let beat = 0; beat < beats; beat++) {
      scene.time.delayedCall(beat * beatMs, () => {
        audio.play(SOUND.pickaxe)
        this.parts.beat()
        const sprite = this.parts.cidaSprite()
        if (!sprite) return
        const base = { x: sprite.scaleX, y: sprite.scaleY }
        scene.tweens.add({
          targets: sprite,
          scaleX: base.x * beatSquash.x,
          scaleY: base.y * beatSquash.y,
          duration: beatSquash.ms / 2,
          yoyo: true,
          onComplete: () => sprite.setScale(base.x, base.y),
        })
      })
    }
    scene.time.delayedCall(beats * beatMs, () => {
      const head = this.parts.cidaHead() ?? bag.buttonMouth()
      flying.fly(
        toolTierIcon(tool, tier),
        head,
        () => bag.buttonMouth(),
        1,
        () => {
          this.busy = false
          this.forging = undefined
          bag.tradeDone()
          bag.pulseButton()
          audio.play(SOUND.buy)
          toast.show(FORGE_TEXT.done(tool, tier), toolTierIcon(tool, tier))
        },
        MONEY_FLIGHT,
      )
    })
  }
}
