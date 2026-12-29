import {
  dishOf,
  FARM_REFUSAL,
  panLoadOf,
  type CookingDish,
  type DishId,
  type FarmCommand,
  type ItemStack,
  type Recipe,
  type XpGain,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { SOUND } from '../constants/audio'
import { COOKING_PLACE, COOKING_TEXT, FIRE_WAIT_MS, type CookingPlaceId } from '../constants/cooking'
import type { GameFeedback } from '../state/GameFeedback'
import type { BagView } from '../ui/BagPanel'
import { waitWords } from '../ui/duration'
import { prefersReducedMotion } from '../ui/kit/feel'
import { DEFAULT_FLIGHT } from '../ui/kit/FlyingIcons'
import type { CookingFire } from './CookingFire'
import type { FarmSession } from './FarmSession'
import type { FarmUi } from './FarmUi'
import type { ScreenSpace } from './ScreenSpace'
import { XpTally } from './XpTally'

export interface CookingParts {
  scene: Phaser.Scene
  session: FarmSession
  ui: FarmUi
  space: ScreenSpace
  feedback: GameFeedback
}

type CookCommand = Extract<FarmCommand, { type: 'assar' | 'cozinhar' }>

/** What goes in is drawn this small as it lands. */
const LANDING_SCALE = 0.5

/**
 * A place with a fire where a dish cooks by itself: the yard's oven (#263) and the kitchen's stove (#803). The farmer
 * picks it in the recipe book, the lenha (none for what is served raw) and the ingredients fly in, the server's clock does the rest, and a balloon with
 * the dish calls him to take it out.
 */
export abstract class CookingPlace {
  protected readonly reduced = prefersReducedMotion()
  private readonly xp: XpTally
  /** What the farmer just put in and what he just took out: they fly on the server's yes. */
  private goingIn: readonly ItemStack[] = []
  private comingOut?: DishId
  /** The fire only lights as the lenha lands, or by this moment of the scene's clock. */
  private litFrom = 0

  protected constructor(
    protected readonly parts: CookingParts,
    private readonly id: CookingPlaceId,
  ) {
    parts.ui.audio.load([SOUND.oven])
    this.xp = new XpTally(parts.feedback)
    const { start, take } = COOKING_PLACE[id]
    parts.session.on('answered', (command, outcome) => {
      if (outcome.refusal) return
      if (command.type === start) this.flyIn()
      if (command.type === take) this.flyOut(outcome.xpGain)
    })
  }

  /** The recipe book, open on what can be cooked now. */
  protected abstract book(): BagView

  /** The fire on the screen; none while the farmer is somewhere else. */
  protected abstract get fire(): CookingFire | undefined

  /** The dish on it, as the player's own doc has it. */
  protected get dish(): CookingDish<DishId> | undefined {
    return this.parts.session.store.doc[this.id]
  }

  protected get isReady(): boolean {
    const { dish } = this
    return !!dish && this.parts.session.store.now() >= dish.readyAt
  }

  /** The dish as the fire shows it: from the lenha's landing on. */
  protected get dishOnFire(): CookingDish<DishId> | undefined {
    return this.parts.scene.time.now >= this.litFrom ? this.dish : undefined
  }

  bubble(): { iconId: string; caption: { text: string } } {
    const { icon, verb } = COOKING_PLACE[this.id]
    const { dish } = this
    const left = dish ? dish.readyAt - this.parts.session.store.now() : 0
    const text = !dish ? verb : left > 0 ? waitWords(left) : COOKING_TEXT.take
    return { iconId: dish?.product ?? icon, caption: { text } }
  }

  /** Opens the book, says how long the dish still takes, or takes it out. */
  use(): void {
    const { session, ui, feedback } = this.parts
    const { dish } = this
    if (!dish) {
      ui.bag.open([this.book()])
      return
    }
    const { product, readyAt } = dish
    if (!this.isReady) {
      ui.toast.showCooldown(dishOf(product)!.name, waitWords(readyAt - session.store.now()), product)
      return
    }
    const { refusal } = session.run({ type: COOKING_PLACE[this.id].take })
    if (refusal === FARM_REFUSAL.bagFull) feedback.emit('bagFull', { toast: true })
    else if (!refusal) this.comingOut = product
  }

  /** Puts a dish on with what the Bolsa holds now, as the server sees it. False when something is no longer there. */
  protected start(command: CookCommand, { ingredients }: Pick<Recipe, 'ingredients'>): boolean {
    const { session, ui, scene } = this.parts
    const load = panLoadOf(session.store.doc.inventory, ingredients)?.taken ?? []
    if (session.run(command).refusal) {
      ui.audio.play(SOUND.denied)
      ui.toast.show(COOKING_TEXT.changed, load[0]?.itemId)
      return false
    }
    this.goingIn = load
    this.litFrom = this.reduced ? 0 : scene.time.now + FIRE_WAIT_MS
    return true
  }

  private flyIn(): void {
    const { scene, space } = this.parts
    const { bag, flying, audio } = this.parts.ui
    const { fuel, loading } = COOKING_PLACE[this.id]
    const load = this.goingIn
    const { fire, dish } = this
    this.goingIn = []
    const light = () => {
      this.litFrom = Math.min(this.litFrom, scene.time.now)
      audio.play(SOUND.toolStowed)
    }
    if (this.reduced || !fire) {
      light()
      return
    }
    const look = { ...DEFAULT_FLIGHT, endScale: LANDING_SCALE }
    const isRaw = !!dish && !!dishOf(dish.product)!.isRaw
    if (isRaw) light()
    else flying.fly(fuel, bag.buttonCentre(), () => space.toScreen(fire.place('mouth')), 1, light, look)
    let afterMs = isRaw ? 0 : loading.afterMs
    const { everyMs } = loading
    for (const { itemId, qty, quality } of load) {
      const food = () => space.toScreen(fire.place('food'))
      const flight = { ...look, stars: quality, delayMs: afterMs, everyMs }
      flying.fly(itemId, bag.buttonCentre(), food, qty, () => audio.playInRow(SOUND.itemIn), flight)
      afterMs += everyMs * qty
    }
  }

  private flyOut(xpGain: XpGain | undefined): void {
    const { space } = this.parts
    const { bag, flying, audio } = this.parts.ui
    const { fire, comingOut } = this
    this.comingOut = undefined
    this.xp.add(xpGain)
    const from = fire ? space.toScreen(fire.balloonCentre) : bag.buttonCentre()
    this.xp.flush(from)
    if (!comingOut) return
    const land = () => {
      bag.pulseButton(this.reduced)
      audio.play(SOUND.toolTaken)
    }
    if (this.reduced || !fire) land()
    else flying.fly(comingOut, from, () => bag.buttonCentre(), 1, land)
  }
}
