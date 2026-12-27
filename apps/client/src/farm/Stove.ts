import { panLoadOf, STOVE_SIDE, type StoveRecipe, type UsePlace } from '@ff2/shared'
import type Phaser from 'phaser'
import { PAN_STEAM } from '../constants/ambient'
import { SOUND } from '../constants/audio'
import { COOKING_GESTURE, COOKING_PLACE, FIRE_LOOK, STOVE_LOOK } from '../constants/cooking'
import { ACTION } from '../constants/interaction'
import type { PieceLight } from '../constants/lighting'
import type { Player } from '../entities/Player'
import type { ActionBubbles } from '../interaction/ActionBubbles'
import type { ChosenAction } from '../interaction/Interactable'
import { stoveView } from '../ui/StoveBook'
import { ChimneySmoke } from '../world/ChimneySmoke'
import { pieceCoversPoint } from '../world/pieceOpacity'
import { RisingPuffs } from '../world/RisingPuffs'
import { CookingFire } from './CookingFire'
import { CookingPlace, type CookingParts } from './CookingPlace'
import type { RoomPiece } from './HouseRoom'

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
    this.goThere(() => this.use())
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
        actions: [ACTION.walk, ACTION.cook],
        outline: { images: [image] },
        onSelection: (selected) => (this.selected = selected),
      },
      {},
      { [ACTION.cook]: this.bubble() },
    )
    ui.audio.play(SOUND.bubbles)
    return true
  }

  choose({ action }: ChosenAction): boolean {
    if (action !== ACTION.cook) return false
    // The book opens where he is, and says how long a dish still takes; for one that is ready he goes there.
    if (this.isReady) this.goThere(() => this.use())
    else this.use()
    return true
  }

  /** Once a frame while the farmer is in the house. */
  update(): void {
    const { standing } = this
    if (!standing) return
    const { fire, smoke, steam, image } = standing
    fire.update(this.dishOnFire, this.parts.session.store.now(), { selected: this.selected })
    smoke.update(0, 0)
    const { x, y } = STOVE_LOOK.lid
    steam.update(fire.isBurning, image.x + x, image.y + y, image.depth + STOVE_LOOK.steamOver)
  }

  protected book() {
    const { session, ui } = this.parts
    return stoveView(
      session.store.doc,
      (recipe) => {
        ui.bag.close()
        this.goThere(() => this.cook(recipe))
      },
      (text, icon) => ui.toast.show(text, icon),
    )
  }

  private cook({ product, ingredients }: StoveRecipe): void {
    // The Bolsa may have changed on the way: what goes in is what it holds as he gets there, as the server sees it.
    const load = panLoadOf(this.parts.session.store.doc.inventory, ingredients)
    if (this.start({ type: COOKING_PLACE.stove.start, product }, load?.taken ?? [])) this.getItGoing()
  }

  /** He bends to feed the fire, then works over the pan. Walking away ends it: the dish cooks by itself. */
  private getItGoing(): void {
    const { player, scene } = this.parts
    const { feedFire, stir } = COOKING_GESTURE
    player.startWork(feedFire.cycle)
    scene.time.delayedCall(feedFire.ms, () => {
      if (!player.isDoing(feedFire.cycle)) return
      player.loopWork(stir.cycle)
      scene.time.delayedCall(stir.ms, () => {
        if (player.isDoing(stir.cycle)) player.endWork()
      })
    })
  }

  /** He walks to where one cooks from and faces it; the server hears where he stands before what he does. */
  private goThere(use: () => void): void {
    const { session, player, walkBeside } = this.parts
    if (!this.standing) return
    walkBeside({ ...this.standing.piece, spot: STOVE_SIDE }, () => {
      session.reportPosition(player.position, player.facing, false)
      use()
    })
  }
}
