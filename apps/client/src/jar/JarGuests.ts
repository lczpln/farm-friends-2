import type Phaser from 'phaser'
import { JAR_CREATURE } from '../constants/porchJar'
import type { WorldLighting } from '../world/WorldLighting'
import { driftOf, mannerOf, perchOf, type Manner, type Perch } from './jarFlight'
import { JarCreature } from './JarCreature'
import type { JarStand } from './JarStand'

/** One of those waiting in the jar: its picture, where it rests and what sets it apart. */
export interface JarGuest {
  creature: JarCreature
  perch: Perch
  manner: Manner
}

/** Draws one where it waits on the jar, with a firefly's `light` at this hour. */
export function drawWaiting(guest: JarGuest, stand: JarStand, now: number, light: number, stirs: boolean): void {
  const { creature, perch, manner } = guest
  const drift = driftOf(now, perch, creature.night, manner)
  creature
    .setVisible(!perch.hidden)
    .overGround(stand.restingDepth)
    .moveTo(stand.foot.x + perch.x + drift.x, stand.foot.y + perch.y + drift.y)
  const look = { light, behindGlass: !perch.hovers }
  // A butterfly in the air never closes its wings.
  if (stirs || (perch.hovers && !creature.night)) creature.stir(now, look)
  else creature.rest(now, look)
}

/** A firefly's light at the hour `lighting` shows: already on at dusk, before the night's lamps. */
export function fireflyLight({ hour }: WorldLighting): number {
  return Math.min(1, JAR_CREATURE.duskLight + hour.lights)
}

/** The butterflies on the jar's flowers, its glass and the deck, or the fireflies in it: one per hour away (#206). */
export class JarGuests {
  private guests: JarGuest[] = []

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly stand: JarStand,
    private readonly lighting: WorldLighting,
  ) {}

  get count(): number {
    return this.guests.length
  }

  /** So many wait now, as butterflies or fireflies. */
  settle(count: number, night: boolean): void {
    for (const { creature } of this.takeOff()) creature.destroy()
    for (let i = 0; i < count; i++) {
      const manner = mannerOf(i)
      this.guests.push({ creature: new JarCreature(this.scene, night, manner.phase), perch: perchOf(i, night), manner })
    }
  }

  /** They are off, the highest first: whoever opened the jar flies them from here. */
  takeOff(): JarGuest[] {
    const guests = this.guests
    this.guests = []
    return guests.sort((a, b) => a.perch.y - b.perch.y)
  }

  /** Once a frame, `shown` while the porch is. */
  update(now: number, shown: boolean): void {
    const light = fireflyLight(this.lighting)
    for (const guest of this.guests) {
      if (shown) drawWaiting(guest, this.stand, now, light, false)
      else guest.creature.setVisible(false)
    }
  }
}
