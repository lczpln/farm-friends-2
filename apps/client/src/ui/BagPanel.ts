import type { PlayerStore } from '../state/PlayerStore'
import { isDesktopLayout } from '../constants/render'
import { THEFT_ICON } from '../constants/theft'
import Phaser from 'phaser'
import { type PlayerDoc, type ItemStack, pendingLoot, type CropSheet, itemName } from '@ff2/shared'
import { MYSTERY_COLOUR, MYSTERY_NAME, TRADE_FEEL } from '../constants/shop'
import { SOUND } from '../constants/audio'
import { COUNT_FONT_KEY, ICONS_KEY } from '../constants/entry'
import { BAG_SHEET_ART, CARPENTRY_SCENE, bagFrameScene, bagPaperScene } from '../constants/entryArt'
import {
  BAG,
  BAG_LAYER,
  BAG_SHEET,
  BAG_SLOT,
  FOOTER_FEEL,
  LEVEL_PIP,
  SHEET_STAGE,
  QUALITY_STAR_ICON,
  UI_DEPTH,
} from '../constants/ui'
import { STALL_FEEL } from '../constants/village'
import { closeUpOf, closingUp, type CloseUp } from './bag/closeUp'
import { ShopControls, type PlankState, type QuantityPart } from './bag/ShopControls'
import { ShopInput } from './bag/ShopInput'
import { priceFor, shopPages, quantityFor } from './bag/shopModel'
import { BagButton } from './bag/BagButton'
import { BagSheet } from './bag/BagSheet'
import type { SheetStage } from './bag/SheetStage'
import { footerContent, type Deal, type FooterContent } from './bag/footerDeal'
import { iconFrame } from './icons'
import { OnFirstOpen } from './window/OnFirstOpen'
import { CountBadge, type CountBadgeLook, ensurePressedSlotTexture } from './kit/pressedSlot'
import { prefersReducedMotion, pressFeel, pulseFeel } from './kit/feel'
import { Pip } from './kit/Pip'

/** One cell of the panel: an item's icon, its quality stars and the text at its lower right (a count, a price). */
export interface BagEntry {
  /** A clue replaces the identity and the entire receipt until this offer unlocks. */
  mystery?: string
  pendingLoot?: boolean
  locked?: boolean
  family?: string
  artwork?: { texture: string; frame: string | number; scale?: number }
  /** Larger receipt image independent of the grid ingredient. */
  previewFrame?: string
  /** The same from a sheet of its own, at the size it is drawn. */
  preview?: { texture: string; frame: string }
  itemId: string
  /** Quality stars (0 to 3), drawn as star icons on the cell's top left. */
  quality: number
  qty: number
  label: string
  /** A Nível the entry waits for (a forge tier, #170): a small medal with the number on the slot's top left. */
  level?: number
  /** Its place on a stall (#756): two slots may hold the same item, at two prices. */
  slot?: number
  /** Drawn in the cell instead of the item (the coin of a slot sold out); the receipt still shows the item. */
  cellIcon?: string
  /** A small mark on the cell's top left (the coin of a slot sold in part). */
  badge?: string
  /** An empty place to fill (a "+", #765): a tap on it turns to the tab with this index instead of picking it. */
  opensTab?: number
  /** Shown faded (a seed of the day sold out at the crate, #135): its slot and icon paler (BAG.dimmedAlpha) and its icon grey, the count stays readable. */
  dimmed?: boolean
}

export type BagLine = readonly (
  string | { icon: string } | { text: string; warn?: boolean; small?: boolean } | { struck: string }
)[]
interface Ingredient {
  itemId: string
  name: string
  have: number
  need: number
}

/** The heading shares its row with the dish's stats, leaving space for up to three ingredients (`RECIPE_KINDS_MAX`). */
export interface BagRecipe {
  summary: BagLine
  ingredients: readonly Ingredient[]
}

export type BagPoint = { x: number; y: number }
export interface BagAction {
  label: string
  disabled?: boolean
  /** Feedback on a denied tap only. Never submits the transaction. */
  onDisabled?(): void
  locked?: boolean
  /** An icon before the label (the coin of "Coletar"). */
  icon?: string
  /** A material spent by the action, shown after the label on the same plank. */
  cost?: { itemId: string; qty: number }
  /** Small capitals under the label of an action with a cost: what it is about to use up ("com tomate perfeito"). */
  note?: string
  /** Omit for single-step actions. A one-unit limit keeps both +/- buttons in place. */
  max?: number
  startMax?: boolean
  /** The player also picks the price of one, within a band (their stall, #765). */
  price?: PriceChoice
  run?(qty: number, centre: BagPoint, price?: number): void
}

/** Whole réis from `min` to `max`, in steps; it starts at `start`. */
export interface PriceChoice {
  min: number
  max: number
  step: number
  start: number
}

/** A page of the panel (a folder tab): its icon and title, what it lists and what a tap on a cell does. */
export interface BagView {
  /** Use a fixed grid, selection-only cells and an explicit action plank. */
  shop?: boolean
  /** A single enlarged offer instead of a grid, like the weekly fair. */
  featured?: boolean
  /** Drawn on the paper instead of a grid: the view then has no entries, and its receipt is about `whole`. */
  stage?: SheetStage
  heading?: string
  families?: readonly string[]
  /**
   * A small key at the header's right for the whole view ("Guardar iguais", #409): its icon, how many stacks it would
   * move (a pip; greyed at none) and what it does. The heading then stands at the left.
   */
  quick?: { iconId: string; count: () => number; run: () => void }
  /** How many slots the list has, the empty ones included (the Baú, #409): they make the pages. */
  slots?(): number
  /** The line for a page whose slots are all empty (default: `emptyTitle`). */
  emptyPage?: string
  /** A page may prefer an affordable item when first shown. */
  firstPick?(entries: readonly BagEntry[]): number
  actionOf?(entry: BagEntry): BagAction | undefined
  descriptionOf?(entry: BagEntry): string | BagLine | undefined
  /**
   * The seed card behind the receipt's "i": the Bolsa, and a seed shop, whose `price` quote stays beside the card and
   * under it (#648). Transfers and sales never offer it.
   */
  cropOfSeed?(itemId: string): CropSheet | undefined
  recipeOf?(entry: BagEntry): BagRecipe
  detailsOf?(entry: BagEntry, qty: number): readonly BagLine[] | undefined
  /** The tab's icon, shown open or closed. */
  tabIcon: string
  /** The texture shown as the tab's icon instead, once painted: a seller's head (#766). */
  tabPicture?(): string | undefined
  title(): string
  /** An icon after the open tab's title (the coin after the box's sum). */
  titleIcon?: string
  /** The line an empty view shows in the paper's middle, under its faded icon (the tab's unless `emptyIcon`). */
  emptyTitle: string
  emptyIcon?: string
  entries(): readonly BagEntry[]
  /**
   * What the receipt shows while no cell is picked, when the view has something to say as a whole ("Coletar tudo",
   * #765). It is answered by `nameOf`, `dealOf`, `detailsOf` and `actionOf` like any entry. A tap on the picked cell
   * comes back to it.
   */
  whole?(): BagEntry | undefined
  /** The name the footer shows for an item (default: the item's own name). */
  nameOf?(entry: BagEntry): string | undefined
  /**
   * What the next tap on a selected item moves, for the footer's receipt and amount (#350). Every view answers: the
   * receipt is never empty. `qty` is the quantity picked in a shop.
   */
  dealOf(entry: BagEntry, qty?: number): Deal
  /** A tap on a cell; `centre` is the cell's centre on the screen (where a flying icon starts). */
  onTap?(entry: BagEntry, centre: { x: number; y: number }): void
  /**
   * Rows the grid keeps however few entries show (the Baú's two sides, #410: always their 20 slots, so moving stacks
   * one tap after another never shrinks the sheet under the finger).
   */
  minRows?: number
  /** Keep both directions of a Baú transfer labelled, even on the inactive tab. */
  keepTitle?: boolean
  /** What its tab says instead while another one is open; it needs `keepTitle`. */
  closedTitle?(): string
  /** Something in it is ready to be taken: a green check on its closed tab. */
  hasReady?(): boolean
}

/** Opaque pixels in the 32px cadeado frame start at (5, 2). Keep the shackle inside the drawn slot. */
const LOCK = { left: 5, top: 2, inset: 4, scale: 0.56 } as const

/** The bag's counts: small bare digits with their own dark outline, no block over the icon (Lucas 2026-12-10). */
const BAG_COUNT_LOOK: CountBadgeLook = { fontKey: COUNT_FONT_KEY }

/** Plays a sound by its id (GameAudio). */
type PlaySound = (id: string) => void

/** The same stack of items, whatever its count. */
const sameStack = (a: BagEntry, b: BagEntry) =>
  a.itemId === b.itemId && a.quality === b.quality && a.pendingLoot === b.pendingLoot && a.slot === b.slot

// Prediction mutates stacks in place, while server reconciliation can replace them without changing their values.
function bagSnapshot(doc: PlayerDoc) {
  const inventory = doc.inventory.map((stack) => ({ ...stack }))
  const loot = pendingLoot(doc)
  const level = doc.progress.level
  const rod = doc.tools.tiers.vara
  const bait = doc.fishing.bait
  const unchanged = (before: ItemStack[], after: ItemStack[]) =>
    before.length === after.length &&
    before.every(({ itemId, quality, qty }, i) => {
      const stack = after[i]!
      return stack.itemId === itemId && stack.quality === quality && stack.qty === qty
    })
  return () =>
    level === doc.progress.level &&
    rod === doc.tools.tiers.vara &&
    bait === doc.fishing.bait &&
    unchanged(inventory, doc.inventory) &&
    (doc.steal.visit ? unchanged(loot, pendingLoot(doc)) : loot.length === 0)
}

interface Cell {
  icon: Phaser.GameObjects.Image
  slot: Phaser.GameObjects.Image
  stars: Phaser.GameObjects.Image[]
  count: CountBadge
  /** The Nível the entry waits for, a small medal (only forge tiers have one), made the first time one shows. */
  level?: Pip
  /** The cell's pop-in (0 to 1) while the sheet opens. */
  pop: { value: number }
  /** The icon is drawn without colour (a sold-out seed). */
  lock?: Phaser.GameObjects.Image
  greyed: boolean
}

/** The sheet and what is drawn on it. */
interface DrawnSheet {
  sheet: BagSheet
  controls: ShopControls
  input: ShopInput
  /** The lit rim around the selected slot. */
  selectionRim: Phaser.GameObjects.Rectangle
  readonly isOpen: boolean
}

/**
 * The bag (Bolsa, critique 04): the wood Bolsa button at the bottom right opens a sheet (`bag/BagSheet`) with one
 * view at a time; the Bolsa has a single tab shared by all item kinds. The shipping box
 * opens the same sheet with its own views. The grid has 5 columns and its last rows are filled with empty slots, so
 * what the bag holds reads; a tapped item is named at the paper's foot. Cells are a pool, popped in one after another.
 */
export class BagPanel {
  private readonly button: BagButton
  /** All that shows only once a sheet opened. */
  private readonly drawn: OnFirstOpen<DrawnSheet>
  private readonly cells: Cell[] = []
  /** The selected cell (named in the footer), or -1. */
  private selected = -1
  /** Who keeps the sheet as it was drawn, until they let go or the player touches it. */
  private holder?: object
  /** The action plank from a trade's press until it takes the next one, and when it was pressed (scene time). */
  private plank?: PlankState
  private plankTimer?: Phaser.Time.TimerEvent
  private actionPressedAt = 0
  /** The stacks moving up into a sold one's place. */
  private closeUp?: CloseUp
  /** Stands for the sheet as opened: another one each time it opens, closes or turns to another tab. */
  private visit: object = {}
  /** The cell's entry under the finger as it went down: the grid may close up before it lifts. */
  private aimed?: BagEntry
  private page = 0
  private pages = 1
  private qty?: number
  private price?: number
  private shopDeal?: FooterContent
  /** What the open view draws instead of cells. */
  private stage?: SheetStage
  private get sheet(): BagSheet {
    return this.drawn.get().sheet
  }
  private get controls(): ShopControls {
    return this.drawn.get().controls
  }
  private get input(): ShopInput {
    return this.drawn.get().input
  }
  private get selectionRim(): Phaser.GameObjects.Rectangle {
    return this.drawn.get().selectionRim
  }
  /** Open and done moving. */
  private get isSettled(): boolean {
    return this.drawn.made?.sheet.isSettled ?? false
  }
  private get shop() {
    return this.views[this.viewIndex]?.shop === true
  }
  private get metrics() {
    const view = this.views[this.viewIndex]
    if (!view?.shop) return { cell: BAG.cell, x: 0, y: 0 }
    if (view.featured) return { cell: 116, x: 88, y: 85 }
    if (view.minRows === 4) return view.quick || this.pages > 1 ? { cell: 48, x: 26, y: 48 } : { cell: 58, x: 1, y: 2 }
    return { cell: 58, x: 1, y: 56 }
  }
  private entries: readonly BagEntry[] = []
  private bagUnchanged?: () => boolean
  private views: readonly BagView[] = []
  private viewIndex = 0
  /** Cells with an item, and cells drawn (the empty slots after them fill the rows). */
  private shown = 0
  private slots = 0
  /** The grid's top left as last laid out, and the sheet's fade. */
  private grid = { left: 0, top: 0, alpha: 1 }
  /** `bagViews` are the tabs the Bolsa button opens. */
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly bagViews: readonly BagView[],
    private readonly play: PlaySound,
    private readonly store: Pick<PlayerStore, 'onChange' | 'doc'>,
    private readonly blocked?: () => boolean,
  ) {
    this.button = new BagButton(scene, () => {
      this.toggle()
    })
    this.drawn = new OnFirstOpen(() => {
      const controls = new ShopControls(scene)
      const input = new ShopInput(scene, controls, {
        action: () => this.currentAction(),
        change: (n) => {
          this.qty = n
          controls.closeInfo()
          this.nameSelected(0)
        },
        quantity: () => this.selectedQty,
        changePrice: (n) => {
          this.price = n
          this.nameSelected(0)
        },
        price: () => this.selectedPrice,
        page: (dir) => this.changePage(dir),
        quick: () => this.views[this.viewIndex]?.quick?.run(),
        centre: () => this.stage?.target ?? this.cellCentre(this.selected) ?? this.heroCentre(),
        play,
      })
      const sheet = new BagSheet(
        scene,
        () => this.button.corner,
        (index) => this.showTab(index),
        () => {
          input.cancel()
          this.play(SOUND.close)
        },
        () => {
          controls.hide()
          for (const c of this.cells) this.setCellShown(c, false)
          selectionRim.setVisible(false)
          this.setStage(undefined)
        },
      )
      const selectionRim = scene.add
        .rectangle(0, 0, 1, 1)
        .setStrokeStyle(BAG.selection.width * 2, BAG.selection.colour)
        .setScrollFactor(0)
        .setDepth(UI_DEPTH + BAG_LAYER.selection)
        .setVisible(false)
      return {
        sheet,
        controls,
        input,
        selectionRim,
        get isOpen() {
          return sheet.isOpen
        },
      }
    })
    this.button.layout()
    const onResize = () => {
      this.button.layout()
      this.refresh()
    }
    scene.scale.on(Phaser.Scale.Events.RESIZE, onResize)
    // All scenes share the live bag. Shops using the same sheet own their refresh and trade animations.
    const unsubscribe = store.onChange(() => {
      if (this.showingBag && !this.bagUnchanged?.()) this.refresh()
    })
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      unsubscribe()
      scene.scale.off(Phaser.Scale.Events.RESIZE, onResize)
    })
  }

  get showingBag(): boolean {
    return this.isOpen && this.views === this.bagViews
  }

  get isOpen(): boolean {
    return this.drawn.isOpen
  }

  /** Closed and off the screen, so a tap reaches the ground again (for scripted checks). */
  get isGone(): boolean {
    return this.drawn.made?.sheet.isGone ?? true
  }

  /** The Bolsa button's right edge and top: another sheet (the carpentry, #273) rises from there too. */
  get buttonCorner(): { right: number; top: number } {
    return this.button.corner
  }

  /** Whether a game object is the Bolsa's button (a tap on it is not one on the ground). */
  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return this.button.owns(gameObject)
  }

  /** The cells shown, in order (for scripted checks). */
  shownEntries(): readonly BagEntry[] {
    return this.isOpen ? this.entries.slice(0, this.shown) : []
  }

  /** Whether this view is the one open now. */
  isShowing(view: BagView): boolean {
    return this.isOpen && this.views[this.viewIndex] === view
  }

  /** The open view's index among its tabs, or -1 when closed (for scripted checks). */
  get shownTab(): number {
    return this.isOpen ? this.viewIndex : -1
  }

  /** Centre of a cell or a tab on the screen, once the sheet stopped moving (for scripted checks). */
  cellCentre(index: number): { x: number; y: number } | null {
    if (!this.isSettled || index < 0 || index >= this.shown) return null
    if (this.stage?.rows) return this.stage.rows.centreOf(index)
    const icon = this.cells[index]?.icon
    return icon?.visible ? { x: icon.x, y: icon.y } : null
  }

  tabCentre(index: number): { x: number; y: number } | null {
    return this.isSettled ? this.sheet.tabCentre(index) : null
  }

  /** The open sheet's top (tabs included) and middle on the screen: a paper over it opens above, clear of it. */
  get sheetTop(): number {
    return this.sheet.top
  }

  /** The top of the open sheet's tabs on the screen: a plank that belongs to the sheet sits just above it. */
  get tabsTop(): number {
    return this.sheet.tabsTop
  }

  get sheetCentreX(): number {
    return this.sheet.centreX
  }

  /** The Bolsa button's top edge on the screen: what floats over the world keeps above it. */
  get buttonTop(): number {
    return this.button.corner.top
  }

  buttonCentre(): { x: number; y: number } {
    return this.button.centre
  }

  /** Where things flying into the bag go in. */
  buttonMouth(): { x: number; y: number } {
    return this.button.mouth
  }

  /** What was traded lands in its cell, unless the sheet moved on and something else stands there. */
  pulseCell(centre: BagPoint, itemId: string): void {
    const index = this.cells.findIndex((c) => c.icon.visible && c.icon.x === centre.x && c.icon.y === centre.y)
    if (index >= 0 && this.entries[index]?.itemId === itemId) {
      this.placeCell(index)
      const { icon } = this.cells[index]!
      pulseFeel(this.scene, [icon], icon.scaleX)
    }
  }
  /** Something landed in the bag: the button hops and shows it has something new. */
  pulseButton(reducedMotion = false): void {
    if (this.isOpen && !this.shop) return
    this.button.hop(true, reducedMotion)
  }

  /** Something of the player's went back in (the tool in hand): the button hops, but nothing new is shown. */
  nudgeButton(): void {
    if (this.isOpen) return
    this.button.hop(false)
  }

  /** Something did not fit in the Bolsa (#410): the button shakes. */
  refuseFull(): void {
    this.button.refuseFull()
  }

  toggle(): void {
    if (this.blocked?.()) return
    this.play(SOUND.tap)
    if (this.isOpen && (!this.shop || this.views === this.bagViews)) this.close()
    else this.open(this.bagViews)
  }

  /** The trades of one visit to the sheet add up in one amount: this stands for the visit. */
  get tradeRow(): object {
    return this.visit
  }

  /** A trade was sent: the action plank stays pressed until `tradeDone` or `tradeRefused` . */
  awaitTrade(): void {
    this.setPlank({ stage: 'waiting' })
  }

  /** The server said yes, but the thing is still being made: the plank stays held and says so until `tradeDone`. */
  tradeGoesOn(label: string): void {
    // Gone when the player turned to another tab meanwhile.
    if (this.plank) this.setPlank({ stage: 'waiting', label })
  }

  /**
   * The server said yes and the doc has it: the sheet moves on at once, whatever flies over it. What stood after a
   * stack sold whole moves up, and the plank shows a check until it takes the next press.
   */
  tradeDone(): void {
    if (!this.isOpen) return
    const before = this.shownEntries()
    const traded = this.selectedEntry()
    this.refresh()
    this.startCloseUp(before)
    const next = this.selectedEntry()
    const replaced = traded && next && !sameStack(traded, next)
    const doubleTapLeft = this.actionPressedAt + TRADE_FEEL.doubleTapMs - this.scene.time.now
    if (!this.plank) return
    this.setPlank({ stage: 'done' })
    this.plankTimer = this.scene.time.delayedCall(
      Math.max(replaced ? TRADE_FEEL.nextStackMs : TRADE_FEEL.doneMs, doubleTapLeft),
      () => this.setPlank(undefined),
    )
  }

  /** The server said no: the plank can be pressed again. */
  tradeRefused(): void {
    this.setPlank(undefined)
  }

  private freePlank(): void {
    this.plankTimer?.remove()
    this.plankTimer = undefined
    this.plank = undefined
  }

  private setPlank(plank: PlankState | undefined): void {
    this.freePlank()
    this.plank = plank
    if (this.isOpen && this.shop) this.nameSelected()
  }

  private startCloseUp(before: readonly BagEntry[]): void {
    const closeUp = prefersReducedMotion() ? undefined : closeUpOf(before, this.shownEntries(), sameStack)
    this.closeUp = closeUp
    if (!closeUp) return
    const place = () => {
      if (this.closeUp === closeUp) for (let i = 0; i < this.slots; i++) this.placeCell(i)
    }
    place()
    const { delayMs, ms } = TRADE_FEEL.closeUp
    this.scene.tweens.add({
      targets: closeUp,
      share: 1,
      delay: delayMs,
      duration: ms,
      ease: 'Quad.easeOut',
      onUpdate: place,
      onComplete: place,
    })
  }

  /** Where a tab's icon stands on the screen: what goes to the other side flies there. */
  tabIconCentre(index: number): BagPoint | null {
    return this.isSettled ? this.sheet.tabIconCentre(index) : null
  }

  /** Something landed in another tab: its icon hops. */
  hopTab(index: number): void {
    this.sheet.hopTab(index)
  }

  /** The small key had nothing to do. */
  shakeQuick(): void {
    this.controls.shakeQuick()
  }

  /** Shows these cells of the held sheet empty: their stacks are flying out. */
  emptyCells(cells: readonly number[]): void {
    for (const index of cells) {
      const cell = this.cells[index]
      if (!cell) continue
      this.setCellShown(cell, false)
      cell.slot.setVisible(true)
      if (index === this.selected) this.selectionRim.setVisible(false)
    }
  }

  /** Keeps the sheet as it is drawn until the call returned lets go (or the player touches it). */
  holdSheet(): () => void {
    const holder = {}
    this.holder = holder
    return () => {
      if (this.holder !== holder) return
      this.holder = undefined
      this.refresh()
    }
  }

  /** Redraws the panel if open (after the bag changed). */
  refresh(): void {
    if (this.isOpen && !this.holder) this.draw()
  }

  /** Opens these views as tabs, showing the one at `index`. */
  open(views: readonly BagView[], index = 0): void {
    this.resetShop()
    this.views = views
    this.viewIndex = index
    this.entries = []
    this.selected = this.firstPick()
    if (views === this.bagViews) this.button.seen()
    if (this.draw()) {
      this.play(SOUND.open)
      this.popCells()
    }
  }

  close(): void {
    this.visit = {}
    this.drawn.made?.sheet.close()
  }

  /** What the footer shows while open (for scripted checks). */
  footer(): FooterContent | undefined {
    return this.isOpen ? (this.shop ? this.shopDeal : this.sheet.footer) : undefined
  }

  /** The footer coin's centre on the screen while it shows an amount (a sale's coins leave from it). */
  footerCoinCentre(): { x: number; y: number } | null {
    if (!this.isOpen) return null
    return this.shop ? this.controls.coinCentre() : this.sheet.amountCentre()
  }

  blinkShortfall(): void {
    this.controls.blinkShortfall(STALL_FEEL.priceBlinkColour, STALL_FEEL.priceBlinkCount, STALL_FEEL.priceBlinkMs)
  }

  /** Blinks the footer's amount and coin red twice (e.g. missing réis at Tia Lurdinha's stall). */
  blinkFooterPrice(): void {
    this.sheet.blinkFooterPrice(
      STALL_FEEL.priceBlinkColour,
      STALL_FEEL.coinBlinkTint,
      STALL_FEEL.priceBlinkCount,
      STALL_FEEL.priceBlinkMs,
    )
  }

  get selectedQty(): number {
    return this.qty ?? 1
  }
  get selectedPrice(): number {
    return this.price ?? 0
  }
  selectedEntry(): BagEntry | undefined {
    return this.isOpen ? this.pickedOrWhole() : undefined
  }
  private pickedOrWhole(): BagEntry | undefined {
    return this.selected >= 0 ? this.entries[this.selected] : this.views[this.viewIndex]?.whole?.()
  }
  /** The cell a sheet opens on: none while its view has something to say as a whole. */
  private firstPick(): number {
    return this.views[this.viewIndex]?.whole?.() ? -1 : 0
  }
  private forgetChoice(): void {
    this.qty = undefined
    this.price = undefined
  }
  actionLabel() {
    return this.isOpen ? (this.currentAction()?.label ?? null) : null
  }
  actionCentre() {
    return this.isSettled ? this.controls.centre('act') : null
  }
  heroCentre() {
    return this.isSettled ? this.controls.heroCentre() : null
  }
  quantityCentre(part: QuantityPart) {
    return this.isSettled ? this.controls.centre(part) : null
  }
  /** The seed card's "i" (#599, #648); null when the selection has no card. */
  infoCentre() {
    return this.isSettled ? this.controls.centre('info') : null
  }
  quickCentre() {
    return this.isSettled ? this.controls.centre('quick') : null
  }
  pageCentre(dir: -1 | 1) {
    return this.isSettled ? this.controls.centre(dir === 1 ? 'next' : 'prev') : null
  }

  /** The sheet shows what is true now, while what flies finishes its flight over it. */
  private letGo(): void {
    if (!this.holder) return
    this.holder = undefined
    this.draw()
  }

  /** A press on the shop's paper, resolved on what the player sees before the held sheet moves on. */
  private pressShop(x: number, y: number): void {
    const onAction = this.controls.hit(x, y) === 'act'
    if (onAction && this.plank) return
    const selected = this.selectedEntry()
    this.aimed = this.hitCell(x, y)?.entry
    this.letGo()
    if (onAction) {
      // The stack on show is gone: the next one is only shown, never moved by a tap meant for the last.
      const next = this.selectedEntry()
      if (selected && (!next || !sameStack(next, selected))) return
      this.actionPressedAt = this.scene.time.now
    }
    this.input.down(x, y)
  }

  private resetShop() {
    this.visit = {}
    this.holder = undefined
    this.closeUp = undefined
    this.freePlank()
    this.input.cancel()
    this.forgetChoice()
    this.page = 0
  }
  private changePage(dir: -1 | 1) {
    if (this.pages <= 1) return
    if (this.plank?.stage === 'done') this.freePlank()
    this.closeUp = undefined
    this.page = (this.page + dir + this.pages) % this.pages
    this.entries = []
    this.selected = 0
    this.forgetChoice()
    this.play(SOUND.tap)
    this.draw()
    this.popCells()
  }
  private currentAction() {
    const entry = this.selectedEntry()
    return entry && this.views[this.viewIndex]?.actionOf?.(entry)
  }
  /** Turns to another tab of the open sheet. */
  showTab(index: number): void {
    this.play(SOUND.tap)
    this.resetShop()
    this.viewIndex = index
    this.entries = []
    this.selected = this.firstPick()
    this.draw()
    this.popCells()
  }

  /** Draws the open view; true when the sheet was closed and now rises. */
  private draw(): boolean {
    const view = this.views[this.viewIndex]
    if (!view) return false
    if (this.views === this.bagViews) this.bagUnchanged = bagSnapshot(this.store.doc)
    const selectedBefore = this.selected >= 0 ? this.entries[this.selected] : undefined
    const { columns } = BAG
    const shopRows = view.minRows ?? 3
    let pageSlots: number | undefined
    if (view.shop) {
      const pages = shopPages(view, shopRows * columns)
      // Removing a stack can shift the selected one across a page boundary.
      if (selectedBefore && this.views === this.bagViews) {
        const page = pages.findIndex(({ entries }) => entries.some((entry) => sameStack(entry, selectedBefore)))
        if (page >= 0) this.page = page
      }
      this.pages = pages.length
      this.page = Math.min(this.page, pages.length - 1)
      const current = pages[this.page]!
      this.entries = current.entries
      pageSlots = current.slots
      this.controls.setHeader(view, current.heading, this.page, this.pages)
      if (!selectedBefore && this.entries.length && view.firstPick) this.selected = view.firstPick(this.entries)
      else if (this.selected < 0) this.selected = this.firstPick()
    } else {
      this.entries = view.entries()
      this.controls.hide()
    }
    this.keepSelection(view, selectedBefore)
    // A view that keeps its rows shows its empty slots, not the faded icon and line of an empty view.
    const empty = !view.shop && this.entries.length === 0 && view.minRows === undefined
    const fewest = Math.max(BAG_SHEET_ART.minRows, view.minRows ?? 0)
    const rows = view.shop
      ? shopRows
      : Math.min(this.maxRows(), Math.max(fewest, Math.ceil(this.entries.length / columns)))
    // An empty view shows no grid, only its faded icon and one line.
    this.slots = empty || view.stage ? 0 : view.featured ? 1 : (pageSlots ?? rows * columns)
    this.shown = view.stage?.rows ? this.entries.length : Math.min(this.entries.length, this.slots)
    if (this.closeUp?.from.length !== this.shown) this.closeUp = undefined
    this.selected = Math.min(this.selected, this.shown - 1)
    while (this.cells.length < this.slots) this.cells.push(this.makeCell())
    this.cells.forEach((c, i) => {
      this.setCellShown(c, i < this.slots)
      c.slot.setScale(1)
      const entry = i < Math.min(this.shown, this.slots) ? this.entries[i] : undefined
      c.icon.setVisible(entry !== undefined)
      const badge = entry?.pendingLoot ? THEFT_ICON : entry?.locked ? 'cadeado' : entry?.badge
      if (badge && !c.lock)
        c.lock = this.scene.add
          .image(0, 0, ICONS_KEY, iconFrame(this.scene, badge))
          .setScale(LOCK.scale)
          .setScrollFactor(0)
          .setDepth(UI_DEPTH + BAG_LAYER.badge)
      else if (badge) c.lock?.setFrame(iconFrame(this.scene, badge))
      c.lock?.setVisible(!!badge)
      c.count.setVisible(entry !== undefined)
      c.stars.forEach((star, s) => star.setVisible(entry !== undefined && s < entry.quality))
      if (!entry) return
      this.scene.tweens.killTweensOf(c.icon)
      if (entry.artwork) c.icon.setTexture(entry.artwork.texture, entry.artwork.frame)
      else c.icon.setTexture(ICONS_KEY, iconFrame(this.scene, entry.cellIcon ?? entry.itemId))
      c.icon.setOrigin(0.5, 0.5 + (entry.cellIcon ? BAG_SLOT.cellIconLift : 0))
      this.setGreyed(c, entry.dimmed === true)
      if (entry.mystery) c.icon.setTintMode(Phaser.TintModes.FILL).setTint(MYSTERY_COLOUR)
      else c.icon.setTintMode(Phaser.TintModes.MULTIPLY).clearTint()
      c.count.setText(entry.mystery ? '' : entry.label)
      if (entry.level !== undefined && !view.shop) this.levelPipOf(c).show(entry.level)
      else c.level?.hide()
    })
    const tabs = this.views.map((v, i) => ({
      iconId: v.tabIcon,
      picture: v.tabPicture?.(),
      title: (i !== this.viewIndex && v.closedTitle?.()) || v.title(),
      hasReady: i !== this.viewIndex && v.hasReady?.(),
      titleIcon: i === this.viewIndex && empty ? undefined : v.titleIcon,
      keepTitle: v.keepTitle,
    }))
    this.sheet.setEmpty(empty ? { iconId: view.emptyIcon ?? view.tabIcon, text: view.emptyTitle } : undefined)
    this.nameSelected()
    const opening = this.sheet.show(
      tabs,
      this.viewIndex,
      view.shop
        ? {
            ...CARPENTRY_SCENE,
            shop: true,
            dockRight: this.views === this.bagViews && isDesktopLayout(this.scene.scale.width),
          }
        : { frame: bagFrameScene(rows), paper: bagPaperScene(rows) },
      {
        layout: (left, top, alpha) => {
          if (view.shop) this.controls.layout(left, top, alpha)
          const m = this.metrics
          this.grid = { left: left + m.x, top: top + m.y, alpha }
          for (let i = 0; i < this.slots; i++) this.placeCell(i)
          view.stage?.place(left + SHEET_STAGE.x, top + SHEET_STAGE.y, alpha)
        },
        onTap: (x, y) => this.onGridTap(x, y),
        onPointerDown: (x, y) => {
          if (view.shop && this.isSettled) this.pressShop(x, y)
        },
        onPointerMove: (x, y) => this.input.move(x, y),
        onPointerCancel: () => this.input.cancel(),
      },
    )
    this.setStage(view.stage)
    if (view.stage) this.selectionRim.setVisible(false)
    view.stage?.rows?.draw(this.selected)
    return opening
  }

  private setStage(stage: SheetStage | undefined): void {
    if (stage === this.stage) return
    this.stage?.leave()
    this.stage = stage
    stage?.enter()
  }

  /** Follow the same stack through reordering. A replacement stack uses its own default quantity. */
  private keepSelection(view: BagView, before: BagEntry | undefined): void {
    if (!before || this.selected < 0) return
    const now = this.indexOfStack(before, this.selected)
    if (now >= 0) this.selected = now
    else if (view.shop) {
      this.forgetChoice()
      this.selected = this.firstPick() || this.selected
      // Never on an empty place: a tap there leads away.
      if (this.entries[this.selected]?.opensTab !== undefined && view.firstPick)
        this.selected = view.firstPick(this.entries)
    }
  }

  /** Where a stack stands now: still at `index` (two stacks can be alike), else the first like it, or -1. */
  private indexOfStack(stack: BagEntry, index: number): number {
    const there = this.entries[index]
    return there && sameStack(there, stack) ? index : this.entries.findIndex((entry) => sameStack(entry, stack))
  }

  /** The most rows that fit between the HUD's top row and the Bolsa button. */
  private maxRows(): number {
    const room = this.button.corner.top - BAG_SHEET.aboveButton - BAG_SHEET.topClearance
    for (let rows = BAG_SHEET_ART.maxRows; rows > BAG_SHEET_ART.minRows; rows--) {
      if (this.scene.textures.getFrame(bagFrameScene(rows)).height <= room) return rows
    }
    return BAG_SHEET_ART.minRows
  }

  /** The cells pop in one after another (critique 04: 20 ms apart). */
  private popCells(): void {
    const { cascadeMs, cellPopMs } = BAG_SHEET.motion
    for (let i = 0; i < this.slots; i++) {
      const c = this.cells[i]!
      this.scene.tweens.killTweensOf(c.pop)
      c.pop.value = 0
      this.placeCell(i)
      this.scene.tweens.add({
        targets: c.pop,
        value: 1,
        delay: i * cascadeMs,
        duration: cellPopMs,
        ease: 'Back.easeOut',
        onUpdate: () => this.placeCell(i),
        onComplete: () => this.placeCell(i),
      })
    }
  }

  private placeCell(i: number): void {
    const c = this.cells[i]
    if (!c || i >= this.slots) return
    const { columns, countInset } = BAG
    const { cell } = this.metrics
    const { left, top, alpha } = this.grid
    const x = left + (i % columns) * cell
    const y = top + Math.floor(i / columns) * cell
    const { cells, size } = closingUp(this.closeUp, i, columns)
    const aside = Math.round(cells * cell)
    const badgeAlpha = size < 1 ? 0 : alpha * Math.min(1, Math.max(0, c.pop.value))
    const pop = c.pop.value
    const a = alpha * Math.min(1, Math.max(0, pop))
    const selected = i === this.selected
    const scale =
      (BAG_SHEET.motion.cellPopFrom + (1 - BAG_SHEET.motion.cellPopFrom) * pop) * (selected ? BAG.selection.scale : 1)
    const middle = { x: x + cell / 2, y: y + cell / 2 }
    const entryAlpha = i < this.shown && (this.entries[i]?.dimmed || this.entries[i]?.locked) ? a * BAG.dimmedAlpha : a
    const slotSide = cell === BAG.cell ? c.slot.width : cell - 8
    c.slot
      .setPosition(middle.x, middle.y)
      .setScale((slotSide / c.slot.width) * scale)
      .setAlpha(i >= this.shown && this.shop ? a * 0.62 : entryAlpha)
    if (c.lock) {
      const inset = LOCK.inset - (slotSide * scale) / 2
      const lockX = middle.x + inset + (c.lock.width / 2 - LOCK.left) * LOCK.scale
      const lockY = middle.y + inset + (c.lock.height / 2 - LOCK.top) * LOCK.scale
      c.lock.setPosition(Math.round(lockX) + aside, Math.round(lockY)).setAlpha(badgeAlpha)
    }
    c.icon
      .setPosition(middle.x + aside, middle.y)
      .setScale(size * scale * (this.views[this.viewIndex]?.featured ? 2 : 1) * (this.entries[i]?.artwork?.scale ?? 1))
      .setAlpha(this.entries[i]?.mystery ? a : entryAlpha)
    if (selected) {
      const side = slotSide * scale + BAG.selection.width * 2
      this.selectionRim.setPosition(middle.x, middle.y).setSize(side, side).setAlpha(a).setVisible(true)
    }
    c.stars.forEach((star, s) =>
      star
        .setPosition(x + BAG.starX + (this.entries[i]?.pendingLoot ? 16 : 0) + s * BAG.starStep + aside, y + BAG.starY)
        .setAlpha(badgeAlpha),
    )
    c.count.placeBottomRight(x + cell - countInset + aside, y + cell - countInset, badgeAlpha)
    const pipMiddle = BAG.levelInset + LEVEL_PIP.size / 2
    c.level?.setPosition(x + pipMiddle, y + pipMiddle, a, i < this.shown)
  }

  /** The entry under a point of the paper. A stage with lines has no cells. */
  private hitCell(x: number, y: number): { index: number; entry: BagEntry; cell?: Cell } | undefined {
    const rows = this.stage?.rows
    if (rows) {
      const index = rows.at(x, y)
      const entry = index < this.shown ? this.entries[index] : undefined
      return entry && { index, entry }
    }
    const m = this.metrics
    const column = Math.floor((x - m.x) / m.cell)
    const row = Math.floor((y - m.y) / m.cell)
    if (column < 0 || column >= BAG.columns || row < 0) return undefined
    const index = row * BAG.columns + column
    const entry = index < this.shown ? this.entries[index] : undefined
    const cell = this.cells[index]
    return entry && cell ? { index, entry, cell } : undefined
  }

  /** The cell that now holds what the finger went down on. */
  private aimedCell(x: number, y: number): ReturnType<BagPanel['hitCell']> {
    if (!this.aimed) return undefined
    const index = this.indexOfStack(this.aimed, this.hitCell(x, y)?.index ?? -1)
    const entry = index < this.shown ? this.entries[index] : undefined
    const cell = this.cells[index]
    return entry && (cell || this.stage?.rows) ? { index, entry, cell } : undefined
  }

  private onGridTap(x: number, y: number): void {
    if (this.shop && !this.input.up(x, y)) return
    const hit = this.shop ? this.aimedCell(x, y) : this.hitCell(x, y)
    if (!hit) return
    const { index, entry, cell } = hit
    if (entry.opensTab !== undefined) return this.showTab(entry.opensTab)

    const view = this.views[this.viewIndex]
    const before = this.selected
    // A second tap on the picked cell lets it go, where the view has something to say without one.
    const letsGo = before === index && !!view?.whole?.()
    if (before !== index || letsGo) this.forgetChoice()
    // Picking a cell is a new choice, so the action plank answers at once.
    if (this.plank?.stage === 'done') this.freePlank()
    this.selected = letsGo ? -1 : index
    this.nameSelected()
    if (before >= 0) this.placeCell(before)
    this.placeCell(index)
    this.stage?.rows?.draw(this.selected)
    if (cell) pressFeel(this.scene, [cell.icon], cell.icon.scaleX)
    if (view?.shop) {
      this.play(SOUND.tap)
      return
    }
    if (view?.onTap && cell) view.onTap(entry, { x: cell.icon.x, y: cell.icon.y })
    else this.play(SOUND.tap)
  }

  private nameSelected(rollMs: number = FOOTER_FEEL.rollMs): void {
    const entry = this.pickedOrWhole()
    const view = this.views[this.viewIndex]
    if (this.selected < 0) this.selectionRim.setVisible(false)
    if (!entry || !view) {
      this.selectionRim.setVisible(false)
      if (view?.shop) {
        this.shopDeal = undefined
        const name = (this.pages > 1 ? view.emptyPage : undefined) ?? view.emptyTitle
        this.controls.setReceipt({ view, name, qty: 1 })
        this.sheet.setFooter(undefined)
        return
      }
      this.sheet.setFooter(undefined)
      return
    }
    const name = entry.mystery ? MYSTERY_NAME : (view.nameOf?.(entry) ?? itemName(entry.itemId))
    const dealFor = (qty?: number): Deal =>
      entry.mystery ? { kind: 'note', words: entry.mystery } : view.dealOf(entry, qty)
    if (view.shop) {
      const action = view.actionOf?.(entry)
      this.qty = quantityFor(action, this.qty)
      let deal = dealFor(this.qty)
      this.price = priceFor(action, this.price)
      if (action?.max !== undefined && deal.kind === 'price') deal = { ...deal, qty: this.qty }
      if (this.price !== undefined) deal = { kind: 'price', qty: this.qty, unit: this.price }
      this.shopDeal = footerContent(name, deal)
      this.sheet.setFooter(undefined)
      this.controls.setReceipt({ view, entry, action, name, qty: this.qty, price: this.price, deal, plank: this.plank })
      return
    }
    this.sheet.setFooter(footerContent(name, dealFor()), rollMs)
  }

  /** A sold-out item keeps its shape but loses its colour, so it reads "there, but gone" (critic, #135). */
  private setGreyed(c: Cell, greyed: boolean): void {
    if (greyed === c.greyed) return
    c.greyed = greyed
    if (greyed) {
      if (!c.icon.filters) c.icon.enableFilters()
      c.icon.filters!.internal.addColorMatrix().colorMatrix.saturate(BAG.dimmedSaturate)
    } else c.icon.filters?.internal.clear()
  }

  private levelPipOf(c: Cell): Pip {
    c.level ??= new Pip(this.scene, LEVEL_PIP, UI_DEPTH + BAG_LAYER.badge, true)
    return c.level
  }

  private setCellShown(c: Cell, shown: boolean): void {
    c.slot.setVisible(shown)
    if (shown) return
    c.icon.setVisible(false)
    c.lock?.setVisible(false)
    c.count.setVisible(false)
    c.level?.hide()
    for (const star of c.stars) star.setVisible(false)
  }

  private makeCell(): Cell {
    ensurePressedSlotTexture(this.scene, BAG_SLOT.key, BAG.cell - BAG_SLOT.inset * 2)
    const slot = this.scene.add
      .image(0, 0, BAG_SLOT.key)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + BAG_LAYER.slot)
    const icon = this.scene.add
      .image(0, 0, ICONS_KEY)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + BAG_LAYER.icon)
    const stars = Array.from({ length: BAG.maxStars }, () =>
      this.scene.add
        .image(0, 0, ICONS_KEY, iconFrame(this.scene, QUALITY_STAR_ICON))
        .setScrollFactor(0)
        .setDepth(UI_DEPTH + BAG_LAYER.badge),
    )
    const count = new CountBadge(this.scene, UI_DEPTH + BAG_LAYER.badge, BAG_COUNT_LOOK)
    return { slot, icon, stars, count, pop: { value: 1 }, greyed: false }
  }
}
