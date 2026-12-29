import type { Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { CONFETTI } from '../constants/gateDecorations'
import { prefersReducedMotion } from '../ui/kit/feel'
import { depthOfFoot } from '../world/depth'

/** A side of a gate that throws confetti: its image stands on the gate piece's foot. */
type Thrower = Pick<Phaser.GameObjects.Image, 'x' | 'y' | 'visible'>

interface Bit {
  image: Phaser.GameObjects.Rectangle
  x: number
  /** Where it is over the ground, and how high above it. */
  y: number
  height: number
  /** Along the gate's side, and away from it. */
  speedX: number
  speedY: number
  rising: number
  life: number
  phase: number
}

/** Who was near a side of the gate, and how long it rests before it throws again (s). */
interface Watch {
  near: number
  rest: number
}

const { from, up, swing } = CONFETTI

/** Where the gate stands: seen from the farm or from the trail. */
type GatePlace = keyof typeof CONFETTI.reach

/** Confetti thrown over the farm's gate each time one more farmer comes by it, whoever they are. Looks only. */
export class GateConfetti {
  private readonly bits: Bit[] = []
  private readonly watched = new Map<Thrower, Watch>()

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly place: GatePlace,
  ) {}

  /** Bits in the air or on the ground (scripted checks). */
  get count(): number {
    return this.bits.filter(({ life }) => life > 0).length
  }

  /** Once a frame: the sides that throw, and every farmer's feet (world px). */
  update(deltaMs: number, throwers: readonly Thrower[], feet: readonly Vec2[]): void {
    const seconds = deltaMs / 1000
    for (const thrower of this.watched.keys()) if (!throwers.includes(thrower)) this.watched.delete(thrower)
    for (const thrower of throwers) this.watch(thrower, feet, seconds)
    for (const bit of this.bits) if (bit.life > 0) move(bit, seconds)
  }

  private watch(thrower: Thrower, feet: readonly Vec2[], seconds: number): void {
    const near = feet.filter((foot) => this.isNear(thrower, foot)).length
    const before = this.watched.get(thrower)
    const rest = Math.max(0, (before?.rest ?? 0) - seconds)
    // Whoever stands there as it is tied, or as the map opens, did not come by.
    const comesBy = before !== undefined && near > before.near && rest === 0 && thrower.visible
    if (comesBy && !prefersReducedMotion()) this.throwOver(thrower)
    this.watched.set(thrower, { near, rest: comesBy ? CONFETTI.restSeconds : rest })
  }

  /** The ground is seen from the side: what is up or down the screen is twice as far. */
  private isNear(thrower: Thrower, foot: Vec2): boolean {
    return Math.hypot(foot.x - thrower.x, (foot.y - thrower.y) * 2) < CONFETTI.reach[this.place]
  }

  private throwOver({ x, y }: Thrower): void {
    const depth = depthOfFoot(y + CONFETTI.inFront)
    const { least, most } = CONFETTI.lands[this.place]
    for (let n = 0; n < CONFETTI.count; n++) {
      const bit = this.free(n)
      const along = from.left + Math.random() * from.width
      bit.x = x + along
      bit.y = y + along * from.slope + from.front
      bit.height = from.height + Math.random() * from.higher
      bit.rising = up.least + Math.random() * up.more
      bit.speedX = (Math.random() - 0.5) * CONFETTI.across
      bit.speedY = (least + Math.random() * (most - least)) / fallTime(bit)
      bit.life = CONFETTI.livesFor
      bit.phase = Math.random() * Math.PI * 2
      bit.image.setDepth(depth).setVisible(true)
    }
  }

  /** One that has gone, or a new one: a few sizes in the feast's colours. */
  private free(n: number): Bit {
    const gone = this.bits.find(({ life }) => life <= 0)
    if (gone) return gone
    const { colours } = CONFETTI
    const image = this.scene.add.rectangle(0, 0, n % 3 ? 2 : 3, n % 2 ? 2 : 3, colours[n % colours.length])
    const bit: Bit = { image, x: 0, y: 0, height: 0, speedX: 0, speedY: 0, rising: 0, life: 0, phase: 0 }
    this.bits.push(bit)
    return bit
  }
}

/** How long it stays in the air (s): up while its throw lasts, then down at its even pace. */
function fallTime({ height, rising }: Bit): number {
  const top = height + rising ** 2 / (2 * CONFETTI.gravity)
  return rising / CONFETTI.gravity + top / CONFETTI.drift
}

function move(bit: Bit, seconds: number): void {
  bit.life -= seconds
  if (bit.height > 0) {
    bit.rising = Math.max(bit.rising - CONFETTI.gravity * seconds, -CONFETTI.drift)
    bit.height = Math.max(0, bit.height + bit.rising * seconds)
    bit.x += (bit.speedX + Math.sin(bit.life * swing.turn + bit.phase) * swing.px) * seconds
    bit.y += (bit.speedY + bit.speedX * from.slope) * seconds
    bit.speedX *= Math.max(0, 1 - seconds)
  }
  const alpha = Math.min(1, Math.max(0, bit.life / CONFETTI.fadesFor))
  bit.image
    .setPosition(Math.round(bit.x), Math.round(bit.y - bit.height))
    .setAlpha(alpha)
    .setVisible(bit.life > 0)
}
