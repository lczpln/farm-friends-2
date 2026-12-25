import Phaser from 'phaser'
import { ICONS_KEY } from '../../constants/entry'
import { BAG_LAYER, FEEL, UI_DEPTH, QUALITY_STAR_ICON } from '../../constants/ui'
import { iconFrame } from '../icons'

export interface ScreenPoint {
  x: number
  y: number
}

/**
 * Icons that fly across the screen in an arc to where they land (harvest to the bag, coins to the réis), from a
 * pool of images so a burst allocates nothing.
 */
/** How one flight moves: its time, the height of its arc, and the icon's scale as it lands. */
export interface FlightLook {
  stars?: number
  ms: number
  arc: number
  endScale: number
  /** The size it leaves at (a stone off a rock is smaller than the bag's icon); 1 when left out. */
  startScale?: number
  /** Waits this long before the first one leaves (ms); 0 when left out. */
  delayMs?: number
  /** Stands where it leaves from until its turn comes, instead of appearing as it leaves. */
  waitsInPlace?: boolean
  /** Between one icon and the next (ms); the usual stagger when left out. */
  everyMs?: number
  /** Leaves a short trail of fading dots for the eye to follow (a small thing off the floor, #181 critic). */
  trail?: boolean
}

/** A flight's trail: this many dots, one each share of the way, smaller and fading. */
const FLIGHT_TRAIL = { dots: 3, everyShare: 0.22, scale: 0.45, alpha: 0.7, fadeMs: 180 } as const

export const DEFAULT_FLIGHT: FlightLook = { ms: FEEL.flyMs, arc: FEEL.flyArc, endScale: 1 }

export class FlyingIcons {
  private readonly pool: Phaser.GameObjects.Image[] = []

  constructor(
    private readonly scene: Phaser.Scene,
    /** Over the bag by default; a sheet's own flights go over the sheet. */
    private readonly depth: number = UI_DEPTH + BAG_LAYER.flyingIcon,
  ) {}

  /** When the first of `count` icons lands and how long until the last one does (ms). */
  static landings(count: number, look: FlightLook = DEFAULT_FLIGHT): { firstMs: number; spreadMs: number } {
    return {
      firstMs: (look.delayMs ?? 0) + look.ms,
      spreadMs: Math.max(0, count - 1) * (look.everyMs ?? FEEL.flyStaggerMs),
    }
  }

  /**
   * Flies `count` copies of an icon, one after another; `onLand` runs as each one lands. An icon that starts as
   * something smaller in the world (a stone off a rock) starts at the look's `startScale` and grows on the way.
   */
  fly(
    iconId: string,
    from: ScreenPoint,
    to: () => ScreenPoint,
    count = 1,
    onLand: () => void = () => {},
    look: FlightLook = DEFAULT_FLIGHT,
  ): void {
    const frame = iconFrame(this.scene, iconId)
    for (let i = 0; i < count; i++) {
      const icon = this.take()
        .setFrame(frame)
        .setPosition(from.x, from.y)
        .setAlpha(look.waitsInPlace ? 1 : 0)
        .setVisible(look.waitsInPlace ?? false)
        .setScale(look.startScale ?? 1)
      const stars = Array.from({ length: look.stars ?? 0 }, () =>
        this.scene.add
          .image(0, 0, ICONS_KEY, iconFrame(this.scene, QUALITY_STAR_ICON))
          .setDepth(this.depth + 1)
          .setScrollFactor(0)
          .setScale(0.55)
          .setVisible(false),
      )
      const flight = { t: 0 }
      let dots = 0
      this.scene.tweens.add({
        targets: flight,
        t: 1,
        delay: (look.delayMs ?? 0) + i * (look.everyMs ?? FEEL.flyStaggerMs),
        duration: look.ms,
        ease: 'Sine.easeIn',
        onStart: () => icon.setAlpha(1).setVisible(true),
        onUpdate: () => {
          const end = to()
          const x = Phaser.Math.Linear(from.x, end.x, flight.t)
          const lift = Math.sin(flight.t * Math.PI) * look.arc
          icon.setScale(Phaser.Math.Linear(look.startScale ?? 1, look.endScale, flight.t))
          icon.setPosition(Math.round(x), Math.round(Phaser.Math.Linear(from.y, end.y, flight.t) - lift))
          stars.forEach((star, index) =>
            star.setPosition(icon.x + (index - (stars.length - 1) / 2) * 10, icon.y - 14).setVisible(true),
          )
          if (look.trail && dots < FLIGHT_TRAIL.dots && flight.t >= (dots + 1) * FLIGHT_TRAIL.everyShare) {
            dots += 1
            this.trailDot(frame, icon)
          }
        },
        onComplete: () => {
          icon.setVisible(false)
          stars.forEach((star) => star.destroy())
          this.pool.push(icon)
          onLand()
        },
      })
    }
  }

  /** A small copy of the flying icon left where it is, fading out. */
  private trailDot(frame: string | number, icon: Phaser.GameObjects.Image): void {
    const dot = this.scene.add
      .image(icon.x, icon.y, ICONS_KEY, frame)
      .setScrollFactor(0)
      .setDepth(this.depth - 1)
      .setScale(icon.scaleX * FLIGHT_TRAIL.scale)
      .setAlpha(FLIGHT_TRAIL.alpha)
    this.scene.tweens.add({ targets: dot, alpha: 0, duration: FLIGHT_TRAIL.fadeMs, onComplete: () => dot.destroy() })
  }

  private take(): Phaser.GameObjects.Image {
    return this.pool.pop() ?? this.scene.add.image(0, 0, ICONS_KEY).setScrollFactor(0).setDepth(this.depth)
  }
}
