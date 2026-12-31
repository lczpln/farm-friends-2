import { STOVE_SIDE, type StoveRecipe, type UsePlace } from '@ff2/shared'
import type Phaser from 'phaser'
import { PAN_STEAM } from '../constants/ambient'
import { SOUND } from '../constants/audio'
import { COOKING_GESTURES, COOKING_PLACE, FIRE_LOOK, NO_FIRE_GESTURES, STOVE_LOOK } from '../constants/cooking'
import { ACTION } from '../constants/interaction'
import type { PieceLight } from '../constants/lighting'
import type { Player } from '../entities/Player'
import type { ActionBubbles } from '../interaction/ActionBubbles'
import type { ChosenAction } from '../interaction/Interactable'
import { recipeBook } from '../ui/RecipeBook'
import { ChimneySmoke } from '../world/ChimneySmoke'
import { pieceCoversPoint } from '../world/pieceOpacity'
import { RisingPuffs } from '../world/RisingPuffs'
import { CookingFire } from './CookingFire'
import { CookingPlace, type CookingParts } from './CookingPlace'
import type { RoomPiece } from './rooms/FarmRoom'

type Image = Phaser.GameObjects.Image

export interface StoveParts extends CookingParts {
  player: Player
  bubbles: ActionBubbles
  walkBeside: (place: UsePlace, use: () => void) => boolean
  /** Lights the room from one of its pictures; the returned call puts it out. */
  glow: (image: Image, spots: readonly PieceLight[]) => () => void
}

/** The stove as it stands in the room while the farmer is in there. */
interface Standing extends RoomPiece {
  fire: CookingFire
  smoke: ChimneySmoke
  steam: RisingPuffs
}

/**
 * The wood stove in the farmhouse's kitchen (#803). Its bubble opens the recipe book from anywhere in the room; the
 * farmer then walks to it, feeds the fire and works over the pan for a moment, and is free while the dish cooks.
 */
export class Stove extends CookingPlace {
  private standing?: Standing
  private selected = false

  constructor(protected override readonly parts: StoveParts) {
    super(parts, 'stove')
  }

  protected get fire(): CookingFire | undefined {
    return this.standing?.fire
  }

  /** The farmer came in where it stands; none as he goes out, before the room is taken down. */
  show(stove: RoomPiece | undefined): void {
    const { scene, ui, glow } = this.parts
    if (this.standing) {
      const { fire, smoke, steam } = this.standing
      for (const part of [fire, smoke, steam]) part.destroy()
    }
    this.selected = false
    this.standing = stove && {
      ...stove,
      fire: new CookingFire(scene, ui.audio, stove.image, FIRE_LOOK.stove, (spots) => glow(stove.image, spots)),
      smoke: new ChimneySmoke(scene, [stove.image]),
      steam: new RisingPuffs(scene, PAN_STEAM),
    }
  }

  /** A tap on the balloon of a dish that is ready: he goes and takes it out. */
  takeAt(x: number, y: number): boolean {
    if (this.parts.bubbles.isOpen || !this.fire?.isReadyAt(x, y)) return false
    this.goThere(() => this.takeReady())
    return true
  }

  /** A tap on the stove itself opens its bubbles. */
  select(x: number, y: number): boolean {
    const { bubbles, ui } = this.parts
    const { standing } = this
    if (!standing || !pieceCoversPoint(standing.image, x, y)) return false
    const { piece, image } = standing
    bubbles.show(
      {
        target: `piece:${piece.piece}`,
        anchor: { x: image.x, y: image.y - STOVE_LOOK.bubblesAbove },
        tile: piece.position,
        actions: [ACTION.walk, ...(this.isReady ? [ACTION.takeDishes] : []), ACTION.cook],
        outline: { images: [image] },
        onSelection: (selected) => (this.selected = selected),
      },
      {},
      { [ACTION.cook]: this.bubble(), [ACTION.takeDishes]: this.takeBubble() },
    )
    ui.audio.play(SOUND.bubbles)
    return true
  }

  choose({ action }: ChosenAction): boolean {
    // The book opens where he is; for dishes that are ready he goes there.
    if (action === ACTION.takeDishes) this.goThere(() => this.takeReady())
    else if (action === ACTION.cook) this.open()
    else return false
    return true
  }

  /** Once a frame while the farmer is in the house. */
  update(): void {
    const { standing } = this
    if (!standing) return
    const { fire, smoke, steam, image } = standing
    this.refreshSheet()
    fire.update(this.dishesOnFire, this.parts.session.store.now(), { selected: this.selected })
    smoke.update(0, 0)
    const { x, y } = STOVE_LOOK.lid
    steam.update(fire.isBurning, image.x + x, image.y + y, image.depth + STOVE_LOOK.steamOver)
  }

  protected book() {
    const { session, ui } = this.parts
    return recipeBook(
      'stove',
      session.store.doc,
      (recipe, from) => {
        const command = { type: COOKING_PLACE.stove.start, product: recipe.product }
        if (this.isCooking) return this.addToQueue(command, recipe, from)
        ui.bag.close()
        this.goThere(() => this.cook(recipe))
      },
      () => this.isCooking,
      (text, icon) => ui.toast.show(text, icon),
    )
  }

  private cook(recipe: StoveRecipe): void {
    if (this.start({ type: COOKING_PLACE.stove.start, product: recipe.product }, recipe))
      this.getItGoing(recipe.lenha > 0 ? COOKING_GESTURES : NO_FIRE_GESTURES)
  }

  /** One gesture after the other. Walking away ends them: the dish cooks by itself. */
  private getItGoing([gesture, ...next]: readonly (typeof COOKING_GESTURES)[number][]): void {
    const { player, scene } = this.parts
    if (!gesture) return player.endWork()
    player.loopWork(gesture.cycle)
    scene.time.delayedCall(gesture.ms, () => {
      if (player.isDoing(gesture.cycle)) this.getItGoing(next)
    })
  }

  /** He walks to where one cooks from and faces it; the server hears where he stands before what he does. */
  protected goThere(use: () => void): boolean {
    const { session, player, walkBeside } = this.parts
    if (!this.standing) return false
    return walkBeside({ ...this.standing.piece, spot: STOVE_SIDE }, () => {
      session.reportPosition(player.position, player.facing, false)
      use()
    })
  }
}
