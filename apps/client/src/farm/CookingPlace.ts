import {
  dishOf,
  FARM_REFUSAL,
  hasFreePlace,
  MINUTE_MS,
  panLoadOf,
  queueAt,
  type CookingDish,
  type CookingStep,
  type DishId,
  type FarmCommand,
  type ItemStack,
  type Recipe,
  type XpGain,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { SOUND } from '../constants/audio'
import { CHEST_GROWTH } from '../constants/chest'
import { COOKING_PLACE, COOKING_TEXT, FIRE_WAIT_MS, type CookingPlaceId } from '../constants/cooking'
import { COOKING_TAB } from '../constants/cookingQueue'
import type { GameFeedback } from '../state/GameFeedback'
import type { BagPoint, BagView } from '../ui/BagPanel'
import { waitWords } from '../ui/duration'
import { prefersReducedMotion } from '../ui/kit/feel'
import { DEFAULT_FLIGHT } from '../ui/kit/FlyingIcons'
import { payFee } from '../ui/kit/payCoins'
import { queuePage } from '../ui/QueuePage'
import type { CookingFire } from './CookingFire'
import type { FarmSession } from './FarmSession'
import type { FarmUi } from './FarmUi'
import { QueueList } from './QueueList'
import { queueRows } from './queueRows'
import type { ScreenSpace } from './ScreenSpace'
import { XpTally } from './XpTally'

export interface CookingParts {
  scene: Phaser.Scene
  session: FarmSession
  ui: FarmUi
  space: ScreenSpace
  feedback: GameFeedback
}

type Dish = CookingDish<DishId>
type CookCommand = Extract<FarmCommand, { type: 'assar' | 'cozinhar' }>

/** What was asked of the server, for the show its yes sets off. `from` is where on the sheet, if it was asked there. */
type Asked =
  | { what: 'cook'; dish: Dish; load: readonly ItemStack[]; from?: BagPoint }
  | { what: 'take'; dishes: readonly Dish[]; from?: BagPoint }
  | { what: 'grow'; step: CookingStep; firstRow: number; from: BagPoint }

/** What goes in is drawn this small as it lands. */
const LANDING_SCALE = 0.5
/** Several dishes leave one after the other. */
const DISH_EVERY_MS = 220

/**
 * A place with a fire where dishes cook by themselves, one after the other: the yard's oven (#263) and the kitchen's
 * stove (#803). The farmer picks one in the recipe book, the lenha it burns, if any, and the ingredients fly in, the
 * server's clock does the rest, and a balloon calls him to take out what is ready. The book's second tab is the queue.
 */
export abstract class CookingPlace {
  protected readonly reduced = prefersReducedMotion()
  private readonly xp: XpTally
  private readonly list: QueueList
  /** By the number of the command that asked it. */
  private readonly asked = new Map<number, Asked>()
  /** The recipe book and the queue, as last opened, and what they were drawn of. */
  private tabs: readonly BagView[] = []
  private drawnOf = ''
  /** The first dish's fire only lights as the lenha lands, or by this moment of the scene's clock. */
  private litFrom = 0

  protected constructor(
    protected readonly parts: CookingParts,
    private readonly id: CookingPlaceId,
  ) {
    const { scene, session, ui, feedback } = parts
    ui.audio.load([SOUND.oven])
    this.xp = new XpTally(feedback)
    this.list = new QueueList(
      scene,
      ui.audio,
      () => this.rows,
      () => this.now,
    )
    session.on('answered', (_command, outcome, seq) => {
      const asked = this.asked.get(seq)
      if (!this.asked.delete(seq) || !asked) return
      if (outcome.refusal) this.refuse()
      else this.celebrate(asked, outcome.xpGain)
    })
    session.on('refused', (_refusal, _command, seq) => {
      if (this.asked.delete(seq)) this.refuse()
    })
    // Back after a drop: what the server took meanwhile is in the doc and gets no answer of its own.
    session.on('resynced', (answeredSeq) => {
      const settled = [...this.asked.keys()].filter((seq) => seq <= answeredSeq)
      for (const seq of settled) this.asked.delete(seq)
      if (settled.length > 0) this.refuse()
    })
  }

  /** The recipe book, open on what can be cooked now. */
  protected abstract book(): BagView

  /** The fire on the screen; none while the farmer is somewhere else. */
  protected abstract get fire(): CookingFire | undefined

  /** Takes the farmer where he works it from, then does it. False when there is no way there. */
  protected abstract goThere(use: () => void): boolean

  private get now(): number {
    return this.parts.session.store.now()
  }

  /** The dishes in it, as the player's own doc has them. */
  private get dishes(): readonly Dish[] {
    return this.parts.session.store.doc.cooking[this.id].dishes
  }

  private get rows() {
    return queueRows(this.parts.session.store.doc, this.id, this.now)
  }

  get isReady(): boolean {
    return queueAt(this.dishes, this.now).ready.length > 0
  }

  protected get isCooking(): boolean {
    return queueAt(this.dishes, this.now).cooking !== undefined
  }

  /** The dishes as the fire shows them: the first one from the lenha's landing on. */
  protected get dishesOnFire(): readonly Dish[] {
    return this.parts.scene.time.now >= this.litFrom ? this.dishes : queueAt(this.dishes, this.now).ready
  }

  /** The book's bubble; with no free place it says how long the dish on the fire still takes. */
  bubble(): { iconId: string; caption?: { text: string } } {
    const { icon, verb } = COOKING_PLACE[this.id]
    // Beside "Retirar" there is no room for a second caption.
    if (this.isReady) return { iconId: icon }
    const { cooking } = queueAt(this.dishes, this.now)
    if (!cooking || hasFreePlace(this.parts.session.store.doc, this.id))
      return { iconId: icon, caption: { text: verb } }
    return { iconId: cooking.product, caption: { text: waitWords(cooking.readyAt - this.now) } }
  }

  /** The bubble that takes out all that is ready. */
  takeBubble(): { iconId?: string; caption: { text: string } } {
    const { ready } = queueAt(this.dishes, this.now)
    return { iconId: ready[0]?.product, caption: { text: COOKING_TEXT.takeReady(ready.length) } }
  }

  /** Opens the book, on the queue when nothing more can go in. */
  open(): void {
    const { session, ui } = this.parts
    const { doc } = session.store
    const page = queuePage(this.id, {
      doc,
      now: () => this.now,
      list: this.list,
      take: ({ startedAt }, from) => this.askThere(() => this.take(from, startedAt)),
      grow: (step, from) => this.askThere(() => this.grow(step, from)),
      notYet: ({ product, readyAt }) =>
        ui.toast.showCooldown(dishOf(product)!.name, waitWords(readyAt - this.now), product),
      short: () => ui.hud.blinkCoinShort(CHEST_GROWTH.pillBlinks),
    })
    this.tabs = [this.book(), page]
    this.drawnOf = this.sheetState()
    ui.bag.open(this.tabs, hasFreePlace(doc, this.id) ? COOKING_TAB.recipes : COOKING_TAB.queue)
  }

  /** Takes out all that is ready and fits in the Bolsa. */
  takeReady(): void {
    if (this.isReady) this.take()
  }

  /** Once a frame: an open sheet follows the clock. */
  protected refreshSheet(): void {
    if (!this.isSheetOpen) return
    this.list.update()
    // What was asked shows on the server's yes.
    if (this.asked.size > 0) return
    const state = this.sheetState()
    if (state === this.drawnOf) return
    this.drawnOf = state
    this.parts.ui.bag.refresh()
  }

  /** Puts a dish on with what the Bolsa holds now, as the server sees it. False when something is no longer there. */
  protected start(command: CookCommand, { ingredients }: Pick<Recipe, 'ingredients'>, from?: BagPoint): boolean {
    const { session, ui, scene } = this.parts
    const load = panLoadOf(session.store.doc.inventory, ingredients)?.taken ?? []
    const { refusal, seq } = session.run(command)
    if (refusal) {
      ui.audio.play(SOUND.denied)
      ui.toast.show(COOKING_TEXT.changed, load[0]?.itemId)
      return false
    }
    this.expect(seq, { what: 'cook', dish: this.dishes.at(-1)!, load, from })
    if (!from) this.litFrom = this.reduced ? 0 : scene.time.now + FIRE_WAIT_MS
    return true
  }

  /** One more dish behind the ones that cook: the sheet stays open for the next. */
  protected addToQueue(command: CookCommand, recipe: Pick<Recipe, 'ingredients'>, from: BagPoint): void {
    this.askThere(() => this.start(command, recipe, from))
  }

  /** Asked on the sheet: its plank is held until the server answers. */
  private askThere(ask: () => boolean): void {
    this.parts.ui.bag.awaitTrade()
    const isOnTheWay = this.goThere(() => {
      if (!ask()) this.refuse()
    })
    if (!isOnTheWay) this.refuse()
  }

  private take(from?: BagPoint, startedAt?: number): boolean {
    const { session, feedback } = this.parts
    const before = [...this.dishes]
    const { refusal, seq } = session.run({
      type: COOKING_PLACE[this.id].take,
      ...(startedAt !== undefined && { startedAt }),
    })
    const someStayed = !refusal && startedAt === undefined && this.isReady
    if (refusal === FARM_REFUSAL.bagFull || someStayed) feedback.emit('bagFull', { toast: true })
    if (refusal) return false
    const left = new Set(this.dishes.map((dish) => dish.startedAt))
    this.expect(seq, { what: 'take', dishes: before.filter((dish) => !left.has(dish.startedAt)), from })
    return true
  }

  private grow(step: CookingStep, from: BagPoint): boolean {
    const { session, ui } = this.parts
    const firstRow = this.rows.findIndex(({ kind }) => kind === 'more')
    const { refusal, seq } = session.run({ type: COOKING_PLACE[this.id].grow })
    if (refusal) {
      ui.audio.play(SOUND.denied)
      return false
    }
    this.expect(seq, { what: 'grow', step, firstRow, from })
    return true
  }

  private expect(seq: number | undefined, asked: Asked): void {
    if (seq !== undefined) this.asked.set(seq, asked)
  }

  private celebrate(asked: Asked, xpGain: XpGain | undefined): void {
    if (asked.from) this.settleSheet()
    if (asked.what === 'take') this.flyOut(asked.dishes, xpGain, asked.from)
    else if (asked.what === 'grow') this.showGrowth(asked)
    else if (asked.from) this.flyToQueue(asked.dish, asked.from)
    else this.flyIn(asked)
  }

  private get isSheetOpen(): boolean {
    return this.tabs.some((view) => this.parts.ui.bag.isShowing(view))
  }

  private settleSheet(): void {
    this.drawnOf = this.sheetState()
    if (this.isSheetOpen) this.parts.ui.bag.tradeDone()
  }

  /** The sheet shows what is true again and its plank can be pressed. */
  private refuse(): void {
    if (!this.isSheetOpen) return
    const { bag } = this.parts.ui
    bag.tradeRefused()
    bag.refresh()
  }

  /** What an open sheet changes with: the dishes and the minutes each still takes. */
  private sheetState(): string {
    const { now } = this
    const minutes = (readyAt: number) => Math.max(0, Math.ceil((readyAt - now) / MINUTE_MS))
    return this.dishes.map(({ startedAt, readyAt }) => `${startedAt} ${minutes(readyAt)}`).join()
  }

  private showGrowth({ step, firstRow, from }: Extract<Asked, { what: 'grow' }>): void {
    const { hud, flying, audio } = this.parts.ui
    payFee({ hud, flying, audio }, step.price, () => from)
    if (this.isSheetOpen) this.list.popIn(firstRow, this.rows.length - firstRow)
  }

  /** The dish goes from the recipes to the queue's tab. */
  private flyToQueue({ product, quality }: Dish, from: BagPoint): void {
    const { bag, flying, audio } = this.parts.ui
    const tab = bag.tabIconCentre(COOKING_TAB.queue)
    const land = () => {
      bag.hopTab(COOKING_TAB.queue)
      audio.play(SOUND.itemIn)
    }
    if (this.reduced || !tab) return land()
    flying.fly(product, from, () => tab, 1, land, { ...DEFAULT_FLIGHT, endScale: LANDING_SCALE, stars: quality })
  }

  private flyIn({ dish, load }: Extract<Asked, { what: 'cook' }>): void {
    const { scene, space } = this.parts
    const { bag, flying, audio } = this.parts.ui
    const { fuel, loading } = COOKING_PLACE[this.id]
    const { fire } = this
    const light = () => {
      this.litFrom = Math.min(this.litFrom, scene.time.now)
      audio.play(SOUND.toolStowed)
    }
    if (this.reduced || !fire) {
      light()
      return
    }
    const look = { ...DEFAULT_FLIGHT, endScale: LANDING_SCALE }
    const { lenha } = dishOf(dish.product)!
    if (lenha > 0) flying.fly(fuel, bag.buttonCentre(), () => space.toScreen(fire.place('mouth')), lenha, light, look)
    else light()
    let afterMs = lenha > 0 ? loading.afterMs : 0
    const { everyMs } = loading
    for (const { itemId, qty, quality } of load) {
      const food = () => space.toScreen(fire.place('food'))
      const flight = { ...look, stars: quality, delayMs: afterMs, everyMs }
      flying.fly(itemId, bag.buttonCentre(), food, qty, () => audio.playInRow(SOUND.itemIn), flight)
      afterMs += everyMs * qty
    }
  }

  private flyOut(dishes: readonly Dish[], xpGain: XpGain | undefined, sheet?: BagPoint): void {
    const { space } = this.parts
    const { bag, flying, audio } = this.parts.ui
    const { fire } = this
    this.xp.add(xpGain)
    const from = sheet ?? (fire ? space.toScreen(fire.balloonCentre) : bag.buttonCentre())
    this.xp.flush(from)
    const land = () => {
      bag.pulseButton(this.reduced)
      audio.play(SOUND.toolTaken)
    }
    if (this.reduced || !fire) return land()
    dishes.forEach(({ product }, i) =>
      flying.fly(product, from, () => bag.buttonCentre(), 1, land, { ...DEFAULT_FLIGHT, delayMs: i * DISH_EVERY_MS }),
    )
  }
}
