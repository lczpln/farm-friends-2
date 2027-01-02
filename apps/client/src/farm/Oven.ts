import type { RepairsView } from '@ff2/shared'
import type Phaser from 'phaser'
import { COOKING_PLACE, FIRE_LOOK } from '../constants/cooking'
import { recipeBook } from '../ui/RecipeBook'
import type { WorldLighting } from '../world/WorldLighting'
import { CookingFire } from './CookingFire'
import { CookingPlace, type CookingParts } from './CookingPlace'

/** The wood oven in the yard, once Tio Cedinho mended it (#263). A visitor sees what bakes in it, never what is ready. */
export class Oven extends CookingPlace {
  protected readonly fire: CookingFire

  constructor(
    parts: CookingParts,
    image: Phaser.GameObjects.Image,
    readonly pieceId: number,
    lighting: WorldLighting,
    private readonly visitorJob: () => RepairsView['oven'],
  ) {
    super(parts, 'oven')
    const glow = (spots: Parameters<WorldLighting['carryLights']>[1]) => lighting.carryLights(image, spots)
    this.fire = new CookingFire(parts.scene, parts.ui.audio, image, FIRE_LOOK.oven, glow)
  }

  get usable(): boolean {
    return this.parts.session.canWork && this.fire.works
  }

  isReadyAt(x: number, y: number): boolean {
    return this.usable && this.fire.isReadyAt(x, y)
  }

  override open(): void {
    if (this.usable) super.open()
  }

  update(hidden: boolean, selectedPiece?: number): void {
    const { session } = this.parts
    const shown = !hidden && this.fire.works
    if (session.canWork) this.refreshSheet()
    const now = session.store.now()
    const dishes = session.canWork
      ? this.dishesOnFire
      : (this.visitorJob() ?? []).filter(({ readyAt }) => readyAt > now)
    this.fire.update(shown ? dishes : [], now, {
      hidden,
      selected: selectedPiece === this.pieceId,
    })
  }

  /** The farmer walked to it before anything opened. */
  protected goThere(use: () => void): boolean {
    use()
    return true
  }

  protected book() {
    const { session, ui } = this.parts
    return recipeBook(
      'oven',
      session.store.doc,
      (recipe, from) => {
        const command = { type: COOKING_PLACE.oven.start, product: recipe.product }
        if (this.isCooking) this.addToQueue(command, recipe, from)
        else if (this.start(command, recipe)) ui.bag.close()
        else ui.bag.refresh()
      },
      () => this.isCooking,
      (text, icon) => ui.toast.show(text, icon),
    )
  }
}
