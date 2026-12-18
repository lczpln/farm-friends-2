import { cartStops, MINE_CART_PIECE, MINE_CART_STOPS, tileToWorld, vec2, type PlayerDoc, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { CART_SOUND } from '../constants/audio'
import { ACTION, ACTION_ICONS } from '../constants/interaction'
import { EFFECT } from '../constants/effects'
import { CART_RIDE_FEEL, cartStopCaption } from '../constants/mine'
import type { Player } from '../entities/Player'
import { WorkEffects } from '../farm/WorkEffects'
import type { BubbleOption } from '../interaction/Interactable'
import { pieceNameOf } from '../world/pieceName'

/** The seated farmer sorts just under the cart (depth is world px of the foot), so the tub's front covers the legs. */
const CART_SEAT_UNDER = 0.5

/**
 * The mine cart on a floor (#184): its bubbles are the stops the player reached (a stop not reached yet shows greyed),
 * and the ride is a show: the cart with the farmer in it rolls out of view down the rails, and on the other floor
 * it rolls in and the farmer hops out, the rails clacking under it and a thud where it stops. The room decides the ride; this only shows it.
 */
export class MineCart {
  readonly image: Phaser.GameObjects.Image | undefined
  /** The cart's foot (tiles). */
  readonly foot: Vec2 | undefined
  private readonly rest = vec2()
  private readonly effects: WorkEffects
  /** How far along the rails the last dust puff went off (tiles), so the ride puffs every `dustEveryTiles`. */
  private lastDust = 0

  constructor(
    private readonly scene: Phaser.Scene,
    pieceImages: readonly Phaser.GameObjects.Image[],
    feet: readonly Vec2[],
    private readonly floor: number,
    private readonly play: (id: string) => void,
  ) {
    this.effects = new WorkEffects(scene)
    const index = pieceImages.findIndex((image) => pieceNameOf(image) === MINE_CART_PIECE)
    this.image = pieceImages[index]
    this.foot = feet[index]
    if (this.image) {
      this.rest.x = this.image.x
      this.rest.y = this.image.y
    }
  }

  /**
   * The cart's arc after "walk": one bubble per stop the player reached; with none yet, the next stop greyed, so the
   * tap answers and says how deep to go.
   */
  options(doc: PlayerDoc): BubbleOption[] {
    const stop = (floor: number, empty: boolean): BubbleOption => ({
      action: ACTION.cart,
      iconId: ACTION_ICONS.cart,
      stop: floor,
      empty,
      caption: { text: cartStopCaption(floor) },
    })
    const reached = cartStops(doc, this.floor)
    if (reached.length > 0) return reached.map((floor) => stop(floor, false))
    const next = MINE_CART_STOPS.find((floor) => floor > this.floor)
    return next === undefined ? [] : [stop(next, true)]
  }

  /** The farmer climbs in and the cart rolls away up the rails, out of view (ease in); then `gone`. */
  rideOut(player: Player, gone: () => void): void {
    const image = this.image
    if (!image || !this.foot) {
      gone()
      return
    }
    this.seat(player)
    this.play(CART_SOUND.leaves)
    const ride = { t: 0 }
    this.lastDust = 0
    this.scene.tweens.add({
      targets: ride,
      t: 1,
      duration: CART_RIDE_FEEL.outMs,
      ease: 'Quad.easeIn',
      onUpdate: () => this.roll(player, ride.t),
      onComplete: gone,
    })
  }

  /** On arrival by cart: the cart and the farmer in it wait up the rails, out of view, for `rollIn`. */
  waitUpTheRails(player: Player): void {
    if (!this.image || !this.foot) return
    this.seat(player)
    this.roll(player, 1)
  }

  /** The cart rolls in to its place (ease out) and the farmer hops out onto `landing`; then `done`. */
  rollIn(player: Player, landing: Vec2, done: () => void): void {
    if (!this.image || !this.foot) {
      done()
      return
    }
    const ride = { t: 1 }
    this.lastDust = CART_RIDE_FEEL.tiles
    this.play(CART_SOUND.arrives)
    this.scene.tweens.add({
      targets: ride,
      t: 0,
      duration: CART_RIDE_FEEL.inMs,
      ease: 'Quad.easeOut',
      onUpdate: () => this.roll(player, ride.t),
      onComplete: () => {
        this.roll(player, 0)
        this.play(CART_SOUND.stops)
        this.effects.playAtPoint(EFFECT.dust, this.foot!.x, this.foot!.y, CART_RIDE_FEEL.stopDustScale)
        player.setRaised(undefined)
        player.leapTo(landing.x, landing.y, CART_RIDE_FEEL.hopOut, done)
      },
    })
  }

  /** The farmer stands in the tub, just behind the cart's foot and drawn under it, so its front hides the legs. */
  private seat(player: Player): void {
    const image = this.image!
    player.placeAt(this.foot!.x, this.foot!.y - CART_RIDE_FEEL.seatBehind)
    player.setRaised(image.depth - CART_SEAT_UNDER)
  }

  /**
   * Cart and farmer `t` of the way up the rails (0 at rest, 1 out of view), fading as they go. The tub jumps on each
   * rail joint and the wheels kick up dust, so the ride reads as rolling, not sliding.
   */
  private roll(player: Player, t: number): void {
    const image = this.image!
    const along = t * CART_RIDE_FEEL.tiles
    const shift = tileToWorld(-along, 0, vec2())
    const joint = (along / CART_RIDE_FEEL.rattleEveryTiles) % 1
    const rattle = t > 0 && t < 1 && joint < 0.5 ? CART_RIDE_FEEL.rattlePx : 0
    image.setPosition(this.rest.x + shift.x, this.rest.y + shift.y - rattle).setAlpha(1 - t)
    player.placeAt(this.foot!.x - along, this.foot!.y - CART_RIDE_FEEL.seatBehind)
    player.sprite.setAlpha(1 - t)
    player.setLift(rattle)
    if (Math.abs(along - this.lastDust) >= CART_RIDE_FEEL.dustEveryTiles) {
      this.lastDust = along
      this.effects.playAtPoint(EFFECT.dust, this.foot!.x - along, this.foot!.y)
    }
  }
}
