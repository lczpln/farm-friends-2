import type Phaser from 'phaser'
import { isBrejoDeck, vec2, worldToTile, type Vec2 } from '@ff2/shared'
import { DEPTH } from '../../constants/depth'
import { depthOfFoot } from '../../world/depth'
import type { PaintedWater } from '../../world/water/PaintedWater'
import { pad, riverGate, type Place } from './land'
import { clamp, pose, ripple, sprite, type Image } from './MarshAtlas'

type Action = 'idle' | 'blink' | 'croak' | 'walk' | 'dive' | 'hidden' | 'swim' | 'surface' | 'jump'
const rest = [1, 2, 3, 4, 3, 2] as const
const throat = [1, 2, 3, 3, 2, 1] as const

/** Look for a landing in open water on the frog's own side of the bank. */
function landing(home: Vec2, side: number, water: PaintedWater, place: Place) {
  const open = (x: number, y: number) => {
    if (!water.isWaterAt(x, y)) return false
    const tile = worldToTile(x, y, vec2())
    if (place === 'rio') return Math.abs(tile.x - riverGate.x) > 0.58
    return !isBrejoDeck(Math.floor(tile.x) - pad, Math.floor(tile.y) - pad)
  }
  for (const dx of [side * 38, -side * 39, side * 49, -side * 51]) {
    for (const dy of place === 'rio' ? [-18, -25, -34, -43] : [14, -12, 26, -26, 37]) {
      const x = home.x + dx,
        y = home.y + dy
      if (open(x, y) && open(x - 12, y) && open(x + 12, y) && open(x, y - 5) && open(x, y + 5)) return vec2(x, y)
    }
  }
  for (const r of [24, 40, 56, 72]) {
    for (const dx of [r, 0, -r])
      for (const dy of [-r / 2, r / 2]) {
        if (open(home.x + dx, home.y + dy)) return vec2(home.x + dx, home.y + dy)
      }
  }
  throw new Error('Frog needs open water beside the landing')
}

export class Frog {
  private readonly image: Image
  private readonly splash: Image
  private readonly pond: Vec2
  private readonly at: Vec2
  private readonly from = vec2()
  private action: Action = 'idle'
  private start = -1
  private wait = 0
  private splashAt = -Infinity
  private side: number
  private cycle = 0
  private nextExcursion = 0
  private nextCall = 0
  private nextWalk = 0
  private nextBlink = 0
  private awake = false

  constructor(
    scene: Phaser.Scene,
    water: PaintedWater,
    private readonly place: Place,
    private readonly home: Vec2,
    side: number,
    private readonly index: number,
    private readonly distance: number,
  ) {
    this.side = side
    this.home = vec2(Math.round(home.x), Math.round(home.y))
    this.at = { ...this.home }
    this.pond = landing(this.home, side, water, place)
    this.image = sprite(scene, 'sapo-idle-1', this.home, depthOfFoot(home.y) + 0.1).setVisible(false)
    this.splash = sprite(scene, 'respingo', this.pond, DEPTH.waterOutlines).setVisible(false)
  }

  private begin(action: Action, time: number) {
    this.action = action
    this.start = time
    this.from.x = this.at.x
    this.from.y = this.at.y
    if (action === 'dive' || action === 'jump') {
      const target = action === 'dive' ? this.pond : this.home
      this.side = target.x < this.from.x ? -1 : 1
    }
  }

  private plan(time: number) {
    const seed = (this.index * 89 + this.cycle++ * 61) % 311
    this.nextBlink = time + 810 + seed * 4
    this.nextCall = time + 1950 + seed * 5
    this.nextWalk = time + 3110 + seed * 7
    this.nextExcursion = time + 6800 + seed * 25
  }

  private show(frame: string, n: number) {
    const image = pose(this.image, 'sapo-' + frame + '-' + n)
    image
      .setOrigin(0.5, 1 - 1 / image.height)
      .setFlipX(this.side < 0)
      .setPosition(Math.round(this.at.x), Math.round(this.at.y))
      .setDepth(depthOfFoot(this.at.y) + 0.1)
      .setVisible(true)
  }

  private arc(to: Vec2, t: number, height: number) {
    const a = clamp(t)
    this.at.x = this.from.x + (to.x - this.from.x) * a
    this.at.y = this.from.y + (to.y - this.from.y) * a - 4 * a * (1 - a) * height
  }

  update(time: number, foot: Vec2, front: number, fraction: number, rain: boolean, quiet: boolean) {
    const allowed = !quiet && this.distance < front && (this.place !== 'rio' || fraction > 0.14 + this.index * 0.42)
    const near = Math.hypot(this.at.x - foot.x, this.at.y - foot.y) < 58
    if (!this.awake) {
      this.awake = true
      this.plan(time)
      if (allowed) this.begin('idle', time)
      else {
        this.at.x = this.pond.x
        this.at.y = this.pond.y
        this.begin('hidden', time)
      }
    }
    if (
      (!allowed || near) &&
      (this.action === 'idle' || this.action === 'blink' || this.action === 'croak' || this.action === 'walk')
    )
      this.begin('dive', time)
    const age = time - this.start
    const frameMs = 82
    const beat = Math.floor(age / frameMs)
    switch (this.action) {
      case 'idle': {
        const breath = 165 + ((this.index * 47) % 119)
        this.show('idle', rest[(Math.floor(age / breath) + this.index) % rest.length]!)
        if (time >= this.nextExcursion || (rain && time >= this.nextExcursion - 2700)) this.begin('dive', time)
        else if (time >= this.nextBlink) {
          this.nextBlink = time + 4070 + this.index * 159
          this.begin('blink', time)
        } else if (time >= this.nextCall) {
          this.nextCall = time + (rain ? 2360 : 4750) + this.index * 130
          this.begin('croak', time)
        } else if (time >= this.nextWalk) {
          this.nextWalk = time + 2750 + this.index * 230
          if (this.at.x !== this.home.x) this.side = Math.sign(this.home.x - this.at.x)
          this.begin('walk', time)
        }
        break
      }
      case 'blink':
        this.show('pisca', age < 60 || age >= 145 ? 1 : 2)
        if (age >= 205) this.begin('idle', time)
        break
      case 'croak':
        this.show('canto', throat[Math.min(5, Math.floor(age / 122))]!)
        if (age >= 732) this.begin('idle', time)
        break
      case 'walk': {
        const frame = Math.min(8, Math.floor(age / 92) + 1)
        this.at.x = this.from.x + frame * this.side
        this.show('passo', frame)
        if (age >= 736) this.begin('idle', time)
        break
      }
      case 'dive': {
        // The second dive frame already has its face in the water.
        const contact = 7 * frameMs
        this.arc(this.pond, (age - 2 * frameMs) / (5 * frameMs), 22)
        if (beat < 6) this.show('salto', beat + 1)
        else this.show('mergulho', Math.min(3, beat - 5))
        if (age >= contact && this.splashAt < this.start) this.splashAt = time
        if (beat >= 9) {
          this.begin('hidden', time)
          this.wait = 1250 + this.index * 156
        }
        break
      }
      case 'hidden':
        this.image.setVisible(false)
        if (allowed && age >= this.wait && Math.hypot(foot.x - this.home.x, foot.y - this.home.y) > 74) {
          this.side = Math.sign(this.home.x - this.pond.x)
          this.begin('swim', time)
        }
        break
      case 'swim': {
        // A kick advances, then coasts. No movement in the resting pose.
        const k = clamp(age / 1040) * 2
        const kick = Math.floor(k) + 1 - (1 - (k % 1)) ** 2
        this.at.x = this.from.x + this.side * kick * 4
        this.show('nado', 1 + (Math.floor(age / 130) % 4))
        if (age >= 1040) this.begin('surface', time)
        break
      }
      case 'surface':
        this.show('volta', Math.min(4, 1 + Math.floor(age / 100)))
        if (age >= 400) this.begin('jump', time)
        break
      case 'jump':
        this.arc(this.home, (age - 162) / 410, 22)
        this.show('salto', beat >= 8 ? 1 : beat + 1)
        if (beat >= 9) {
          this.plan(time)
          this.begin('idle', time)
        }
        break
    }
    const t = (time - this.splashAt) / 960
    if (t < 1) ripple(this.splash, this.pond.x, this.pond.y, t, true)
    else if (this.action === 'swim') ripple(this.splash, this.at.x, this.at.y, (age % 665) / 665)
    else this.splash.setVisible(false)
  }
}
