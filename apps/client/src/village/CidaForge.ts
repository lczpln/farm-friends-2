import type { Room } from '@colyseus/sdk'
import {
  FORGE_REFUSAL,
  FORGE_TOOLS,
  VILLAGE_MSG,
  forgeShortfall,
  nextForgeTier,
  openForgeOrder,
  type ForgeRequestKind,
  type ForgeResultReply,
  type ForgeTool,
  type ForgeUpgradeRequest,
} from '@ff2/shared'
import Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { FORGE_FEEL, FORGE_ICON, FORGE_REFUSAL_TEXT, FORGE_TEXT } from '../constants/forge'
import { COIN_ICON, FEEL } from '../constants/ui'
import { toolTierIcon } from '../constants/wilds'
import { onRoomMessage } from '../net/onRoomMessage'
import { sendIfOpen } from '../net/sendIfOpen'
import type { PlayerStore } from '../state/PlayerStore'
import type { BagEntry, BagPanel, BagView } from '../ui/BagPanel'
import type { Deal } from '../ui/bag/footerDeal'
import { formatReis } from '../ui/formatReis'
import type { FlyingIcons, ScreenPoint } from '../ui/kit/FlyingIcons'
import type { Toast } from '../ui/kit/Toast'
import { CidaSmelt } from './CidaSmelt'
import { ForgePaper } from './ForgePaper'

export interface CidaForgeParts {
  scene: Phaser.Scene
  room: Room
  store: PlayerStore
  bag: BagPanel
  toast: Toast
  audio: GameAudio
  flying: FlyingIcons
  /** Dona Cida's head on the screen (where the coins and bars go, and the new tool comes from). */
  cidaHead: () => ScreenPoint | undefined
  /** Dona Cida's figure: it squashes on each hammer beat. */
  cidaSprite: () => Phaser.GameObjects.Sprite | undefined
  /** One hammer beat on the forja piece (hop, sparks, fire). */
  beat: () => void
  /** The view glides so she stands above the Bolsa and its paper (the forge's show plays on her)... */
  frameCida: () => void
  /** ...and back to the farmer when the Forja closes. */
  unframe: () => void
  /** The board at her door on the screen (#171): an order's coins and bars go there. */
  boardOnScreen: () => ScreenPoint | undefined
  /** The view glides so the board stands above the Bolsa, like her for Forjar. */
  frameBoard: () => void
  /** The forge's fire on the screen (#173): smelted ore goes there by day. */
  fireOnScreen: () => ScreenPoint | undefined
  /** The fire flares as ore goes in. */
  melt: () => void
}

/**
 * Dona Cida's forge in Vila do Sino (#170): Ferramentas opens the Bolsa on the 'Forja' tab, one slot per tool at its
 * next tier (faint while the Nível is not reached or once at gold); a tap shows the ForgePaper above the Bolsa, and
 * Forjar asks the room. On the room's yes the coins and bars fly to her, she hammers three beats, and the new tool flies
 * into the Bolsa.
 */
export class CidaForge {
  private readonly paper: ForgePaper
  private readonly view: BagView
  /** The 'Fundir' tab beside 'Forja' (#173). */
  private readonly smelt: CidaSmelt
  private readonly toolOfIcon = new Map<string, ForgeTool>()
  private busy = false
  private framed = false
  /** Forjar beside her by day, or Encomendar on the board at her door (#171). */
  private kind: ForgeRequestKind = 'upgrade'

  constructor(private readonly parts: CidaForgeParts) {
    const { scene, room } = parts
    this.paper = new ForgePaper(
      scene,
      (tool) => this.forge(tool),
      (tool) => this.refuseLevel(tool),
    )
    this.view = {
      tabIcon: FORGE_ICON,
      title: () => FORGE_TEXT.tab,
      emptyTitle: FORGE_TEXT.tab,
      entries: () => FORGE_TOOLS.map((tool) => this.entryOf(tool)),
      nameOf: (entry) => {
        const tool = this.toolOfIcon.get(entry.itemId)
        return tool ? FORGE_TEXT.toolAt(tool, this.shownTier(tool)) : undefined
      },
      dealOf: (entry) => this.dealOf(entry),
      onTap: (entry) => {
        const tool = this.toolOfIcon.get(entry.itemId)
        if (!tool) return
        parts.audio.play(SOUND.tap)
        this.showPaper(tool)
      },
    }
    this.smelt = new CidaSmelt({
      ...parts,
      target: (at) => (at === 'board' ? parts.boardOnScreen() : parts.fireOnScreen()),
    })
    onRoomMessage<ForgeResultReply>(room, VILLAGE_MSG.forgeResult, (reply) => this.onResult(reply))
    // The paper belongs to the Forja tab: leaving the tab puts it away; closing the Bolsa also gives the view back.
    const watch = () => {
      if (parts.bag.isShowing(this.view)) return
      if (this.paper.isOpen) this.paper.hide()
      if (parts.bag.isShowing(this.smelt.view)) return
      if (this.framed) {
        this.framed = false
        parts.unframe()
      }
    }
    scene.events.on(Phaser.Scenes.Events.UPDATE, watch)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, watch))
  }

  /**
   * Opens the Forja tab (and Fundir beside it, #173): from her bubble to forge now, or from the board at her door to
   * order for midnight (#171).
   */
  open(kind: ForgeRequestKind = 'upgrade'): void {
    this.kind = kind
    this.smelt.setPlace(kind === 'order' ? 'board' : 'anvil')
    this.parts.bag.open([this.view, this.smelt.view])
    this.framed = true
    if (kind === 'order') this.parts.frameBoard()
    else this.parts.frameCida()
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return this.paper.owns(gameObject)
  }

  /** The open paper's Forjar plank on the screen (scripted checks). */
  buttonCentre(): ScreenPoint | undefined {
    return this.paper.buttonCentre()
  }

  /** The tier a tool's slot shows: the next one, or gold once it is there. */
  private shownTier(tool: ForgeTool): number {
    const doc = this.parts.store.doc
    const current = doc.tools.tiers[tool] ?? 0
    return nextForgeTier(doc, tool) ? current + 1 : current
  }

  /** The footer's receipt: the next tier's réis, locked behind its Nível, or a note once the tool is gold. */
  private dealOf(entry: BagEntry): Deal {
    const tool = this.toolOfIcon.get(entry.itemId)
    const doc = this.parts.store.doc
    const tier = tool ? nextForgeTier(doc, tool) : undefined
    if (tool && openForgeOrder(doc, tool)) return { kind: 'note', words: FORGE_TEXT.orderedNote }
    if (!tier) return { kind: 'note', words: FORGE_TEXT.maxedNote }
    if (doc.progress.level < tier.level) return { kind: 'locked', level: tier.level, amount: tier.reis }
    return { kind: 'price', qty: 1, unit: tier.reis }
  }

  private entryOf(tool: ForgeTool): BagEntry {
    const doc = this.parts.store.doc
    const tier = nextForgeTier(doc, tool)
    const itemId = toolTierIcon(tool, this.shownTier(tool))
    this.toolOfIcon.set(itemId, tool)
    // The next tier always in full colour; one the Nível does not reach yet wears its Nível's medal (critic r1).
    const level = tier && doc.progress.level < tier.level ? tier.level : undefined
    return { itemId, quality: 0, qty: 0, label: '', level }
  }

  private showPaper(tool: ForgeTool): void {
    const { bag, store } = this.parts
    this.paper.show(tool, store.doc, bag.sheetCentreX, bag.sheetTop, this.kind)
  }

  /** Forjar: what is missing blinks (the server would say no anyway); else the room is asked. */
  private forge(tool: ForgeTool): void {
    const { store, audio, toast, room } = this.parts
    if (this.busy) return
    const tier = nextForgeTier(store.doc, tool)
    if (!tier) return
    const short = forgeShortfall(store.doc, tool)
    if (short.reis > 0 || short.bars > 0) {
      if (short.reis > 0) this.paper.blink('reis')
      if (short.bars > 0) this.paper.blink('bars')
      audio.play(SOUND.denied)
      toast.show(
        short.reis > 0
          ? FORGE_TEXT.missingReis(formatReis(short.reis))
          : FORGE_TEXT.missingBars(short.bars, tier.bars.itemId),
        short.reis > 0 ? COIN_ICON : tier.bars.itemId,
      )
      return
    }
    this.busy = true
    audio.play(SOUND.tap)
    const message = this.kind === 'order' ? VILLAGE_MSG.forgeOrder : VILLAGE_MSG.forgeUpgrade
    sendIfOpen(room, message, { tool } satisfies ForgeUpgradeRequest)
  }

  private refuseLevel(tool: ForgeTool): void {
    const tier = nextForgeTier(this.parts.store.doc, tool)
    if (!tier) return
    this.parts.audio.play(SOUND.denied)
    this.parts.toast.show(FORGE_TEXT.level(tier.level), toolTierIcon(tool, this.shownTier(tool)))
  }

  private onResult(reply: ForgeResultReply): void {
    const { store, bag, toast, audio } = this.parts
    this.busy = false
    // What the costs were, read before the doc moves on: they fly from the paper.
    const before = nextForgeTier(store.doc, reply.tool)
    const from = { reis: this.paper.costCentre('reis'), bars: this.paper.costCentre('bars') }
    Object.assign(store.doc, reply.doc)
    store.changed()
    if (reply.refusal) {
      bag.refresh()
      audio.play(SOUND.denied)
      toast.show(FORGE_REFUSAL_TEXT[reply.refusal] ?? FORGE_TEXT.closed)
      if (reply.refusal === FORGE_REFUSAL.closed) bag.close()
      else if (this.paper.isOpen) this.showPaper(reply.tool)
      return
    }
    if (reply.kind === 'order') {
      this.payTheBoard(reply.tool, before, from)
      return
    }
    // The slot and the paper keep the old tier until the new tool lands in the Bolsa.
    this.payThenHammer(reply.tool, reply.tier, before, from)
  }

  /** An order (#171): coins and bars arc to the board at her door; the paper says when it comes. */
  private payTheBoard(
    tool: ForgeTool,
    paid: ReturnType<typeof nextForgeTier>,
    from: { reis: ScreenPoint; bars: ScreenPoint },
  ): void {
    const { bag, toast, audio, store } = this.parts
    const board = () => this.parts.boardOnScreen() ?? from.reis
    this.pay(paid, from, board, () => {
      bag.refresh()
      if (this.paper.isOpen) this.showPaper(tool)
      audio.play(SOUND.buy)
      const tier = openForgeOrder(store.doc, tool)?.tier ?? 0
      toast.show(FORGE_TEXT.orderedToast(tool, tier), toolTierIcon(tool, tier))
    })
  }

  /** Coins and bars arc to Dona Cida; when the last lands she hammers, then the new tool flies into the Bolsa. */
  private payThenHammer(
    tool: ForgeTool,
    tier: number,
    paid: ReturnType<typeof nextForgeTier>,
    from: { reis: ScreenPoint; bars: ScreenPoint },
  ): void {
    const head = () => this.parts.cidaHead() ?? from.reis
    this.pay(paid, from, head, () => this.hammer(tool, tier))
  }

  /** The tier's coins and bars fly from the paper to `to`; `done` runs once the last of both has landed. */
  private pay(
    paid: ReturnType<typeof nextForgeTier>,
    from: { reis: ScreenPoint; bars: ScreenPoint },
    to: () => ScreenPoint,
    done: () => void,
  ): void {
    const { flying, audio } = this.parts
    const coins = Math.min(FEEL.maxCoinsFlying, Math.max(1, Math.round((paid?.reis ?? 0) / 1_000)))
    const bars = Math.min(FORGE_FEEL.maxBarsFlying, paid?.bars.qty ?? 0)
    let waiting = 2
    const landed = () => {
      waiting--
      if (waiting === 0) done()
    }
    let coinsIn = 0
    flying.fly(COIN_ICON, from.reis, to, coins, () => {
      coinsIn++
      audio.playInRow(SOUND.coin)
      if (coinsIn === coins) landed()
    })
    if (!paid || bars === 0) return landed()
    let barsIn = 0
    flying.fly(paid.bars.itemId, from.bars, to, bars, () => {
      barsIn++
      if (barsIn === bars) landed()
    })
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
          bag.refresh()
          if (this.paper.isOpen) this.showPaper(tool)
          bag.pulseButton()
          audio.play(SOUND.buy)
          toast.show(FORGE_TEXT.done(tool, tier), toolTierIcon(tool, tier))
        },
      )
    })
  }
}
