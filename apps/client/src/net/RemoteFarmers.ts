import { atDensity, isFacing, tileToWorld, vec2, type FarmerView, type Facing } from '@ff2/shared'
import type Phaser from 'phaser'
import type { Room } from '@colyseus/sdk'
import { FOOT_SHADOW_KEY } from '../constants/assets'
import { CHARACTER_CYCLE } from '../constants/character'
import { DEPTH } from '../constants/depth'
import { REMOTE_DELAY_MS } from '../constants/net'
import { SHADOW_ALPHA } from '../constants/shadow'
import { LABEL_FONT_KEY, NAME_TAG, PAPER_PANEL_CORNER, PAPER_PANEL_KEY } from '../constants/ui'
import { Paperdoll } from '../entities/Paperdoll'
import { placeWhole } from '../ui/entryText'
import { depthOfFoot } from '../world/depth'
import { parseLook } from './parseLook'

/** Height of a name's baseline over a farmer's foot, just above the head (art px; the doll's frame has headroom). */
const NAME_ABOVE_FOOT = atDensity(25)
/** Samples kept per remote farmer: enough to span the drawing delay at the room's patch rate. */
const MAX_SAMPLES = 8

interface Sample {
  at: number
  x: number
  y: number
}

/** Another player in the room: drawn where they were REMOTE_DELAY_MS ago, moving smoothly between updates. */
class RemoteFarmer {
  private readonly samples: Sample[] = []
  private readonly doll: Paperdoll
  private readonly shadow: Phaser.GameObjects.Image
  private readonly name: Phaser.GameObjects.BitmapText
  /** One line of paper behind the name, so it reads over grass and walls alike. */
  private readonly tag: Phaser.GameObjects.NineSlice
  private readonly world = vec2()
  private facing: Facing = 'down'

  constructor(scene: Phaser.Scene, view: FarmerView, now: number) {
    this.doll = new Paperdoll(scene, parseLook(view.look))
    this.shadow = scene.add.image(0, 0, FOOT_SHADOW_KEY).setAlpha(SHADOW_ALPHA).setDepth(DEPTH.shadows)
    this.name = scene.add.bitmapText(0, 0, LABEL_FONT_KEY, view.name).setOrigin(0.5, 1).setDepth(DEPTH.names)
    const c = PAPER_PANEL_CORNER
    const width = this.name.width + NAME_TAG.padding * 2
    const height = Math.max(2 * c, this.name.height + NAME_TAG.padding * 2)
    this.tag = scene.add
      .nineslice(0, 0, PAPER_PANEL_KEY, undefined, width, height, c, c, c, c)
      .setOrigin(0.5, 1)
      .setDepth(DEPTH.names - 1)
    this.take(view, now)
  }

  /** Records the room's latest position when it moved. */
  take(view: FarmerView, now: number): void {
    const last = this.samples[this.samples.length - 1]
    if (isFacing(view.facing)) this.facing = view.facing
    if (last && last.x === view.x && last.y === view.y) return
    this.samples.push({ at: now, x: view.x, y: view.y })
    if (this.samples.length > MAX_SAMPLES) this.samples.shift()
  }

  draw(now: number, moving: boolean): void {
    const at = now - REMOTE_DELAY_MS
    const samples = this.samples
    let x = samples[samples.length - 1]!.x
    let y = samples[samples.length - 1]!.y
    for (let i = samples.length - 1; i > 0; i--) {
      const before = samples[i - 1]!
      const after = samples[i]!
      if (before.at <= at && at <= after.at) {
        const share = (at - before.at) / Math.max(1, after.at - before.at)
        x = before.x + (after.x - before.x) * share
        y = before.y + (after.y - before.y) * share
        break
      }
    }
    if (samples.length > 0 && at < samples[0]!.at) {
      x = samples[0]!.x
      y = samples[0]!.y
    }
    tileToWorld(x, y, this.world)
    this.doll.play(moving ? CHARACTER_CYCLE.walk : CHARACTER_CYCLE.idle, this.facing)
    const sprite = this.doll.sprite
    sprite.setPosition(this.world.x, this.world.y).setDepth(depthOfFoot(this.world.y))
    this.shadow.setPosition(this.world.x, this.world.y)
    placeWhole(this.name, this.world.x, this.world.y - NAME_ABOVE_FOOT)
    this.tag.setPosition(this.name.x, this.name.y + NAME_TAG.padding)
  }

  destroy(): void {
    this.doll.sprite.destroy()
    this.shadow.destroy()
    this.name.destroy()
    this.tag.destroy()
  }
}

/**
 * Everyone else in the farm room (owner or visitors), read from the room's state each frame. The local player is
 * drawn by its own Player, never from the room (it moves at once).
 */
export class RemoteFarmers {
  private readonly farmers = new Map<string, RemoteFarmer>()
  private readonly present = new Set<string>()

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly room: Room,
  ) {}

  update(now = performance.now()): void {
    const farmers = (this.room.state as { farmers?: Map<string, FarmerView> }).farmers
    if (!farmers) return
    this.present.clear()
    farmers.forEach((view, sessionId) => {
      if (sessionId === this.room.sessionId) return
      this.present.add(sessionId)
      let farmer = this.farmers.get(sessionId)
      if (!farmer) {
        farmer = new RemoteFarmer(this.scene, view, now)
        this.farmers.set(sessionId, farmer)
      } else farmer.take(view, now)
      farmer.draw(now, view.moving)
    })
    for (const [sessionId, farmer] of this.farmers) {
      if (this.present.has(sessionId)) continue
      farmer.destroy()
      this.farmers.delete(sessionId)
    }
  }

  get count(): number {
    return this.farmers.size
  }
}
