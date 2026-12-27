import type { RepairsView } from '@ff2/shared'
import type Phaser from 'phaser'
import { FIRE_LOOK } from '../constants/cooking'
import { ovenView } from '../ui/OvenBook'
import type { WorldLighting } from '../world/WorldLighting'
import { CookingFire } from './CookingFire'
import { CookingPlace, type CookingParts } from './CookingPlace'

/** The wood oven in the yard, once Tio Cedinho mended it (#263). A visitor sees what bakes in it. */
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

  override use(): void {
    if (this.usable) super.use()
  }

  update(hidden: boolean, selectedPiece?: number): void {
    const { session } = this.parts
    const shown = !hidden && this.fire.works
    const dish = session.canWork ? this.dishOnFire : this.visitorJob()
    this.fire.update(shown ? dish : undefined, session.store.now(), {
      hidden,
      selected: selectedPiece === this.pieceId,
    })
  }

  protected book() {
    const { session, ui } = this.parts
    return ovenView(
      session.store.doc,
      ({ product, input, units }, quality) => {
        if (this.start({ type: 'assar', product, quality }, [{ itemId: input, qty: units, quality }])) ui.bag.close()
        else ui.bag.refresh()
      },
      (text, icon) => ui.toast.show(text, icon),
    )
  }
}
