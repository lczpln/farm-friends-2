import { FARM_REFUSAL, isDish, mealBlock, msUntilDishFits, type DishId } from '@ff2/shared'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { CAMERA_RECENTRE_MS } from '../constants/camera'
import { CHARACTER_CYCLE } from '../constants/character'
import { HUD_ICON } from '../constants/hud'
import { biteSoundOf, MEAL_ENERGY, MEAL_SHOW, MEAL_TEXT } from '../constants/meals'
import type { Player } from '../entities/Player'
import type { PlayerStore } from '../state/PlayerStore'
import type { BagPanel } from '../ui/BagPanel'
import { waitWords } from '../ui/duration'
import type { FarmHud } from '../ui/FarmHud'
import type { FloatingLabels } from '../ui/kit/FloatingLabels'
import type { Toast } from '../ui/kit/Toast'
import type { WorldWalker } from '../world/WorldWalker'
import { EatenDish } from './EatenDish'
import type { Swallow } from './swallow'

export interface MealTimeParts {
  scene: Phaser.Scene
  swallow: Swallow
  store: PlayerStore
  player: Player
  walker: WorldWalker
  ui: { audio: GameAudio; hud: FarmHud; bag: BagPanel; toast: Toast; labels: FloatingLabels }
  toScreen: (world: Readonly<{ x: number; y: number }>) => { x: number; y: number }
  /** Whether the farmer is on show and free to eat: not in bed, nor in a show of the map's. */
  canShow: () => boolean
  /** On their own feet: up from a seat and off the horse; then `run`. */
  onTheirFeet: (run: () => void) => void
  /** What they are at stops where they stand, to go on after the meal. */
  putWorkDown: () => void
}

/**
 * Eating a dish from the Bolsa (Lucas 2026-12-29): the Bolsa closes at once, the farmer tosses the dish up, catches it
 * and takes a bite, and the energy flies from them into the bar. What they were at waits meanwhile (`isEating`).
 */
export class MealTime {
  private isShown = false
  /** What could not be eaten of the Bolsa when last looked at. */
  private lastBlocks = ''

  constructor(private readonly parts: MealTimeParts) {}

  /** Called now and then: an open Bolsa says by itself which dishes they may eat now. */
  refresh(): void {
    const { store, ui } = this.parts
    const now = store.now()
    const blocks = store.doc.inventory
      .map(({ itemId }) => itemId)
      .filter(isDish)
      .map((dish) => `${dish}:${mealBlock(store.doc, dish, now)}`)
      .join()
    if (blocks === this.lastBlocks) return
    this.lastBlocks = blocks
    ui.bag.refresh()
  }

  /** The map waits while they eat. */
  get isEating(): boolean {
    return this.isShown
  }

  eat(dish: DishId, quality: number): void {
    const { ui, canShow, onTheirFeet } = this.parts
    if (this.isShown || this.refuses(dish)) return
    ui.bag.close()
    if (canShow()) onTheirFeet(() => this.comeIntoView(() => this.show(dish, quality)))
    else this.eatUnseen(dish, quality)
  }

  /** No meal now, and why: the Bolsa stays open. */
  private refuses(dish: DishId): boolean {
    const { store, ui } = this.parts
    const now = store.now()
    const blocked = mealBlock(store.doc, dish, now)
    if (blocked === FARM_REFUSAL.satisfied)
      ui.toast.showCooldown(
        MEAL_TEXT.doesNotFit,
        MEAL_TEXT.fitsIn(waitWords(msUntilDishFits(store.doc, dish, now))),
        dish,
      )
    else if (blocked === FARM_REFUSAL.fullEnergy) ui.toast.show('Energia cheia', HUD_ICON.energy)
    return blocked !== null
  }

  /** The view comes back to the farmer first, when the player had looked away. */
  private comeIntoView(then: () => void): void {
    const { scene, walker, putWorkDown } = this.parts
    this.isShown = true
    putWorkDown()
    if (walker.viewFollows) return then()
    walker.recentre()
    scene.time.delayedCall(CAMERA_RECENTRE_MS, then)
  }

  private show(dish: DishId, quality: number): void {
    this.swallow(dish, quality, (gained) => {
      if (gained === undefined) this.isShown = false
      else this.toss(dish, gained)
    })
  }

  private toss(dish: DishId, gained: number): void {
    const { scene, player, ui } = this.parts
    ui.hud.holdEnergy(gained)
    player.turnTo('down')
    player.startWork(CHARACTER_CYCLE.eat)
    const { sprite } = player
    new EatenDish(
      scene,
      {
        sprite,
        pointOf: (name) => player.pointOf(name),
        pointOfCycle: (cycle, index, name) => player.pointOfCycle(cycle, index, name),
        isEating: () => player.isDoing(CHARACTER_CYCLE.eat),
      },
      dish,
    )
    scene.time.delayedCall(MEAL_SHOW.tossMs, () => ui.audio.play(SOUND.toolTaken))
    scene.time.delayedCall(MEAL_SHOW.biteMs, () => {
      player.holdPose(MEAL_SHOW.biteHoldMs)
      ui.audio.play(biteSoundOf(dish))
      this.energyFlies(gained)
    })
    scene.time.delayedCall(MEAL_SHOW.ms + MEAL_SHOW.biteHoldMs, () => {
      this.isShown = false
      if (player.isDoing(CHARACTER_CYCLE.eat)) player.endWork()
    })
  }

  /** The energy rises over the farmer's head and fills the bar as it lands there. */
  private energyFlies(gained: number): void {
    const { player, ui, toScreen } = this.parts
    const { hud, audio, labels } = ui
    const { aboveHeadPx, holdMs, flyMs, semitones } = MEAL_ENERGY
    const { x, y } = player.sprite
    const at = toScreen({ x, y: y - player.headAboveFoot - aboveHeadPx })
    const land = () => {
      hud.holdEnergy(0)
      hud.pulseEnergy()
      audio.play(SOUND.xpIn, semitones)
    }
    labels.riseThenFly(`+${gained}`, at, () => hud.energyCentre(), { icon: HUD_ICON.energy, holdMs, flyMs }, { land })
  }

  /** In bed, or with another show on: the words alone. */
  private eatUnseen(dish: DishId, quality: number): void {
    this.swallow(dish, quality, (gained) => {
      if (gained === undefined) return
      const { audio, toast } = this.parts.ui
      audio.play(SOUND.itemIn)
      toast.show(`+${gained} de energia`, HUD_ICON.energy)
    })
  }

  /** `then` gets the energy it gave, or undefined when it is refused after all. */
  private swallow(dish: DishId, quality: number, then: (gained: number | undefined) => void): void {
    const { swallow, ui } = this.parts
    swallow(dish, quality, (gained) => {
      if (gained === undefined) ui.audio.play(SOUND.denied)
      then(gained)
    })
  }
}
