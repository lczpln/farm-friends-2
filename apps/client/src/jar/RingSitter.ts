import Phaser from 'phaser'
import { HUD_LAYER, MENU_LAYER } from '../constants/hud'
import { JAR_SOUND, RING_SITTER, type JarSound } from '../constants/porchJar'
import { prefersReducedMotion } from '../ui/kit/feel'
import type { RingFill } from '../ui/hud/hudMath'
import { farewellPoint, ringSeat, type Spot } from './jarFlight'
import { JarCreature } from './JarCreature'

const hasLime = ({ share, rested }: RingFill): boolean => rested - share >= RING_SITTER.leastLime

/**
 * One of the jar's creatures sits by the Nível ring at the lime's end for as long as harvests double (#206), so the eye
 * finds how far it goes; it flies off as the bonus ends. Still, but for a stir as others land beside it.
 */
export class RingSitter {
  private creature: JarCreature | undefined
  /** Where it sits, while there is lime to sit by. */
  private seat: Spot | undefined
  /** Whether harvests still double once the ring is done moving. */
  private lasts = false
  private away = false
  private raised = false
  private stirsUntil = -Infinity
  private leftAt: number | undefined

  constructor(
    private readonly scene: Phaser.Scene,
    private night: boolean,
    private readonly play: (sounds: readonly JarSound[]) => void,
  ) {
    const update = () => this.update()
    scene.events.on(Phaser.Scenes.Events.UPDATE, update)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update))
  }

  /** The ring of a medal at `centre` shows `shown` now, on its way to `target`. */
  follow(centre: Spot, shown: RingFill, target: RingFill): void {
    this.lasts = hasLime(target)
    if (hasLime(shown)) {
      this.leftAt = undefined
      this.seat = ringSeat(shown.rested, centre)
      this.sit()
      return
    }
    // A new Nível empties the ring for a moment on its way: only a bonus that is over sends it off.
    if (this.seat && !this.lasts) this.flyOff()
    else this.creature?.setVisible(this.leftAt !== undefined)
  }

  /** Another one lands beside it. */
  stir(): void {
    this.stirsUntil = this.scene.time.now + RING_SITTER.stirMs
  }

  /** The hour turns it from butterfly into firefly and back. */
  setNight(night: boolean): void {
    if (night === this.night) return
    this.night = night
    this.creature?.destroy()
    this.creature = undefined
    this.sit()
  }

  /** Over the menu's dim with the medal it sits by. */
  setRaised(raised: boolean): void {
    this.raised = raised
    this.creature?.onScreen(this.layer)
  }

  /** Gone with the medal while a new Nível is celebrated. */
  setAway(away: boolean): void {
    this.away = away
    this.sit()
  }

  private get layer(): number {
    return this.raised ? MENU_LAYER.medalNumber : HUD_LAYER.sitter
  }

  private sit(): void {
    if (!this.seat || this.away || this.leftAt !== undefined) {
      this.creature?.setVisible(false)
      return
    }
    this.creature ??= new JarCreature(this.scene, this.night).onScreen(this.layer)
    this.creature.setVisible(true).moveTo(this.seat.x, this.seat.y).still(RING_SITTER.light)
  }

  private flyOff(): void {
    if (this.away || prefersReducedMotion()) {
      this.seat = undefined
      this.creature?.setVisible(false)
      return
    }
    if (this.leftAt !== undefined) return
    this.leftAt = this.scene.time.now
    this.play(JAR_SOUND.farewell[this.night ? 'night' : 'day'])
  }

  private update(): void {
    const { creature, seat } = this
    if (!creature || !seat) return
    const now = this.scene.time.now
    if (this.leftAt === undefined) {
      creature.moveTo(seat.x, seat.y)
      if (now < this.stirsUntil) creature.stir(now)
      else creature.still(RING_SITTER.light)
      return
    }
    const share = (now - this.leftAt) / RING_SITTER.farewell.ms
    if (share < 1) {
      const { x, y } = farewellPoint(share, seat)
      creature.moveTo(x, y).fly(now)
      return
    }
    this.leftAt = undefined
    this.seat = undefined
    creature.setVisible(false)
  }
}
