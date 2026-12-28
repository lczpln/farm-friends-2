import { cartStops, MINE_CART_PIECE, MINE_CART_STOPS, tileToWorld, vec2, type PlayerDoc, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { CART_SOUND } from '../constants/audio'
import { CHARACTER_CYCLE } from '../constants/character'
import { EFFECT } from '../constants/effects'
import { CART_RIDE_FEEL } from '../constants/mine'
import type { Player } from '../entities/Player'
import { WorkEffects } from '../farm/WorkEffects'
import type { BubbleOption } from '../interaction/Interactable'
import { prefersReducedMotion } from '../ui/kit/feel'
import { pieceNameOf } from '../world/pieceName'
import { cartFacing, cartFade, cartHop } from './cartMotion'
import { cartBubbles, cartRows } from './cartOptions'

/** Small depth steps keep the rider between the two halves of the tub. */
const LAYER = 0.001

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
  private front?: Phaser.GameObjects.Image
  private readonly reduced = prefersReducedMotion()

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

  /** The cart's bubbles after "walk" (cartOptions.ts). */
  bubbles(doc: PlayerDoc): BubbleOption[] {
    const next = MINE_CART_STOPS.find((floor) => floor > this.floor)
    return cartBubbles(cartStops(doc, this.floor), next)
  }

  /** The list its bubble turns into. */
  rows(doc: PlayerDoc): BubbleOption[] {
    return cartRows(cartStops(doc, this.floor))
  }

  /** The farmer climbs in and the cart rolls away up the rails, out of view (ease in); then `gone`. */
  rideOut(player: Player, gone: () => void): void {
    if (!this.image || !this.foot || this.reduced) return gone()
    player.face(this.foot.x, this.foot.y)
    this.hop(player, { ...player.position }, true, () => this.depart(player, gone))
  }

  private depart(player: Player, gone: () => void): void {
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
    if (!this.image || !this.foot || this.reduced) return
    this.seat(player, 'arrive')
    this.roll(player, 1)
  }

  /** The cart rolls in to its place (ease out) and the farmer hops out onto `landing`; then `done`. */
  rollIn(player: Player, landing: Vec2, done: () => void): void {
    if (!this.image || !this.foot || this.reduced) {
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
        this.hop(player, landing, false, done)
      },
    })
  }

  private seat(player: Player, leg: 'depart' | 'arrive'): void {
    const image = this.image!
    this.front = this.scene.add
      .image(image.x, image.y, PIECES_ATLAS_KEY, CART_RIDE_FEEL.frontFrame)
      .setDepth(image.depth + 2 * LAYER)
    player.setRaised(image.depth + LAYER)
    player.turnTo(cartFacing(leg))
    player.loopWork(CHARACTER_CYCLE.sit)
  }

  /** Same arc in reverse on arrival. Change sides of the lip at the apex, never through the boards. */
  private hop(player: Player, ground: Vec2, boarding: boolean, done: () => void): void {
    const { foot, image } = this
    if (!foot || !image) return done()
    const flight = { t: 0 }
    if (boarding) player.setRaised(image.depth + LAYER)
    this.scene.tweens.add({
      targets: flight,
      t: 1,
      duration: CART_RIDE_FEEL.hopMs,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        const t = boarding ? flight.t : 1 - flight.t
        const { inside, x, y, lift } = cartHop(ground, foot, t)
        if (inside && !this.front) this.seat(player, 'depart')
        if (!inside && this.front) {
          this.front.destroy()
          this.front = undefined
          player.endWork()
          player.face(ground.x, ground.y)
        }
        player.placeAt(x, y)
        player.setLift(lift)
      },
      onComplete: () => {
        if (!boarding) {
          player.setLift(0)
          player.setRaised(undefined)
          player.placeAt(ground.x, ground.y)
        }
        done()
      },
    })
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
    const { rider, tub } = cartFade(t)
    image.setPosition(this.rest.x + shift.x, this.rest.y + shift.y - rattle).setAlpha(tub)
    this.front!.setPosition(image.x, image.y).setVisible(rider > 0)
    player.sprite.setAlpha(rider)
    player.placeAt(this.foot!.x - along, this.foot!.y)
    player.setLift(CART_RIDE_FEEL.seatLift + rattle)
    if (Math.abs(along - this.lastDust) >= CART_RIDE_FEEL.dustEveryTiles) {
      this.lastDust = along
      this.effects.playAtPoint(EFFECT.dust, this.foot!.x - along, this.foot!.y)
    }
  }
}
