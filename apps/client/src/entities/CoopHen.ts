import { tileToWorld, vec2, type Vec2, type GameMap } from '@ff2/shared'
import type Phaser from 'phaser'
import { LOADING_HEN } from '../constants/entry'
import { HEN_PECK_MS, HEN_CLUCK_EVERY_MS } from '../constants/coop'
import { addSheetAnimations, type AsepriteSheet } from './asepriteSheet'

const delay = ([min, max]: readonly [number, number]) => min + Math.random() * (max - min)
type Activity = 'walk' | 'ciscar' | 'idle' | 'correr' | 'comer' | 'dormir'

/** Cosmetic only. Hens have no blocking footprint or network movement. */
export class CoopHen {
  private readonly sprite: Phaser.GameObjects.Sprite
  private readonly foot = vec2()
  private at: Vec2
  private destination?: Vec2
  private activity: Activity = 'idle'
  private wait = Math.random() * 1500
  private cluck = delay(HEN_CLUCK_EVERY_MS)
  private headingHome = false
  /** Whether it has been seen since the room opened: until then there is no walk to show. */
  private isSettled = false
  private facing = 'down'
  constructor(
    scene: Phaser.Scene,
    private nest: Vec2,
    private feeder: Vec2,
    private map: GameMap,
    private depth: number,
    private sound: (id: string) => void,
  ) {
    const key = LOADING_HEN.textureKey,
      sheet = scene.cache.json.get(key) as AsepriteSheet
    const first = Object.values(sheet.frames)[0]!,
      frame = first.sourceSize ?? first.frame,
      pivot = sheet.meta.pivot!
    this.sprite = scene.add.sprite(0, 0, key).setOrigin(pivot.x / frame.w, pivot.y / frame.h)
    addSheetAnimations(this.sprite, key, sheet)
    this.at = this.wander()
  }
  private wander() {
    for (let i = 0; i < 12; i++) {
      const x = 1.45 + Math.random() * (this.map.widthTiles - 1.9),
        y = 1.45 + Math.random() * (this.map.heightTiles - 2.9)
      if (!this.map.collision.isBlockedAt(x, y)) return { x, y }
    }
    return { ...this.map.spawns.get('da-porta')! }
  }
  feed() {
    this.activity = 'correr'
    this.headingHome = false
    this.destination = { x: this.feeder.x, y: this.feeder.y + 0.62 }
  }
  private sleep() {
    this.at = { ...this.nest }
    this.destination = undefined
    this.headingHome = true
    this.activity = 'dormir'
    this.facing = 'down'
  }
  update(ms: number, day: boolean) {
    // Whoever comes in by night finds it asleep already; only who is there at dusk sees it go to bed.
    if (!this.isSettled && !day) this.sleep()
    this.isSettled = true
    const hungry = this.activity === 'comer' || this.activity === 'correr'
    if (!day && !this.headingHome && !hungry) {
      this.headingHome = true
      this.activity = 'walk'
      this.destination = this.nest
    } else if (day && this.headingHome) {
      this.headingHome = false
      this.activity = 'walk'
      this.destination = this.wander()
    }
    if (day && (this.cluck -= ms) <= 0) {
      this.sound(Math.random() < 0.5 ? 'galinha_1' : 'galinha_2')
      this.cluck = delay(HEN_CLUCK_EVERY_MS)
    }
    if (this.destination) {
      const dx = this.destination.x - this.at.x,
        dy = this.destination.y - this.at.y
      const d = Math.hypot(dx, dy),
        step = ms * (this.activity === 'correr' ? 0.0045 : 0.0014)
      this.facing = Math.abs(dx - dy) > Math.abs(dx + dy) ? (dx > dy ? 'right' : 'left') : dx + dy > 0 ? 'down' : 'up'
      if (d <= step) {
        this.at = { ...this.destination }
        this.destination = undefined
        if (this.activity === 'correr') {
          this.activity = 'comer'
          this.facing = 'right'
          this.wait = 1500
          this.sound('bicar')
        } else if (this.headingHome) {
          this.sleep()
        } else {
          this.activity = 'ciscar'
          this.wait = delay(HEN_PECK_MS)
        }
      } else {
        this.at.x += (dx * step) / d
        this.at.y += (dy * step) / d
      }
    } else if (this.activity !== 'dormir' && (this.wait -= ms) <= 0) {
      if (this.activity === 'idle') {
        this.activity = 'walk'
        this.destination = this.wander()
      } else {
        this.activity = 'idle'
        this.wait = 900 + Math.random() * 1400
      }
    }
    tileToWorld(this.at.x, this.at.y, this.foot)
    this.sprite
      .play(this.activity + '-' + this.facing, true)
      .setPosition(this.foot.x, this.foot.y)
      .setScale(this.headingHome && this.map.widthTiles === 10 ? 0.65 : 0.85)
    const depth = this.depth + this.foot.y + 0.5
    if (this.sprite.depth !== depth) this.sprite.setDepth(depth)
  }
  destroy() {
    this.sprite.destroy()
  }
}
