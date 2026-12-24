import Phaser from 'phaser'
import { BONUS_BRINGER, JAR_LAYER } from '../constants/porchJar'
import type { ScreenPoint } from '../ui/kit/FlyingIcons'
import { bringerPoint } from './jarFlight'
import { JarCreature } from './JarCreature'

interface Bringing {
  creature: JarCreature
  from: ScreenPoint
  sinceMs: number
  touchMs: number
  corner: () => ScreenPoint | undefined
}

/**
 * While the rested bonus lasts, one of the jar's creatures comes out of each harvested plant, flies round to its
 * "+73 XP" and touches it: the "x2" pops in there, and it rides home to the Nível with the label (#206).
 */
export class BonusBringer {
  private readonly out: Bringing[] = []
  private readonly idle: JarCreature[] = []

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly isNight: () => boolean,
  ) {
    const update = () => this.update()
    scene.events.on(Phaser.Scenes.Events.UPDATE, update)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update))
  }

  /**
   * One flies up to the label that shows at `at` and touches it `touchMs` from now. `corner` is where the label ends
   * now, undefined once it has landed (and the one that brought it with it).
   */
  bring(at: ScreenPoint, touchMs: number, corner: () => ScreenPoint | undefined): void {
    this.out.push({
      creature: this.take().setVisible(true),
      from: { x: at.x, y: at.y + BONUS_BRINGER.from },
      sinceMs: this.scene.time.now,
      touchMs,
      corner,
    })
  }

  private update(): void {
    const now = this.scene.time.now
    for (const bringing of [...this.out]) {
      const corner = bringing.corner()
      if (!corner) {
        this.out.splice(this.out.indexOf(bringing), 1)
        this.idle.push(bringing.creature.setVisible(false))
        continue
      }
      const { x, y } = bringerPoint(now - bringing.sinceMs, bringing.touchMs, bringing.from, corner, BONUS_BRINGER)
      bringing.creature.moveTo(x, y).fly(now)
    }
  }

  private take(): JarCreature {
    const night = this.isNight()
    const free = this.idle.findIndex((creature) => creature.night === night)
    if (free >= 0) return this.idle.splice(free, 1)[0]!
    return new JarCreature(this.scene, night).onScreen(JAR_LAYER.bringer)
  }
}
