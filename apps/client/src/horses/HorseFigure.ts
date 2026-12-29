import type { Facing, HorseId, Vec2 } from '@ff2/shared'
import Phaser from 'phaser'
import { RECONNECT_AFTER_MS } from '../constants/net'
import { HORSE_CYCLE, HORSE_LOOK, HORSE_SHADOW_SCALE, RIDING_DEPTH_STEP, type HorseCycle } from '../constants/horses'
import type { AsepriteSheet } from '../entities/asepriteSheet'
import { CharacterSheets } from '../entities/characterSheets'
import { FigureShadow } from '../entities/FigureShadow'
import { horseFramesOf, type HorseFrame, type HorseSheetFrames } from './horseSheets'
import type { Stand } from './Saddle'

/** Phaser's built-in empty texture: what the sprites show until the sheet is loaded. */
const EMPTY_TEXTURE = '__DEFAULT'

/** Where a finger finds a horse: this far to each side of its foot, over it and under it (px). */
export interface TapArea {
  halfWidth: number
  height: number
  below: number
}

/**
 * One horse on the map, waiting or ridden (#888): its picture, what of it passes in front of a rider, and its shadow. It
 * keeps the time of its own cycle, so a rider moves frame by frame with it.
 */
export class HorseFigure {
  readonly body: Phaser.GameObjects.Sprite
  /** Over the rider: the near side of the neck, the ears. Only while somebody sits on it. */
  private readonly front: Phaser.GameObjects.Image
  private readonly shadow: FigureShadow
  private frames: HorseSheetFrames | undefined
  private release: (() => void) | undefined
  private cycle: HorseCycle = HORSE_CYCLE.idle
  private facing: Facing = 'down'
  private index = 0
  /** Time spent on the frame on show. */
  private onFrameMs = 0
  private loopsDone = 0
  private hoofDown = false
  private carries = false
  private shown = true
  private gone = false
  private taps: TapArea | undefined
  /** Settles once it is on show. */
  readonly ready: Promise<void>

  constructor(
    private readonly scene: Phaser.Scene,
    readonly horse: HorseId,
  ) {
    this.body = scene.add.sprite(0, 0, EMPTY_TEXTURE).setVisible(false)
    this.front = scene.add.image(0, 0, EMPTY_TEXTURE).setVisible(false)
    this.shadow = new FigureShadow(scene, this.body)
    this.shadow.scaleFoot(HORSE_SHADOW_SCALE)
    this.ready = this.load()
  }

  private async load(): Promise<void> {
    const { sheet: key } = HORSE_LOOK[this.horse]
    while (!this.gone && this.scene.sys.isActive()) {
      try {
        const release = await CharacterSheets.of(this.scene).acquire(this.scene, [key])
        if (this.gone) return release()
        this.release = release
        this.dress(key)
        return
      } catch (error) {
        if (this.gone || !this.scene.sys.isActive()) return
        console.error('[horse] retrying its sheet', error)
        await new Promise<void>((resolve) => this.scene.time.delayedCall(RECONNECT_AFTER_MS, resolve))
      }
    }
  }

  private dress(key: string): void {
    const sheet = this.scene.cache.json.get(key) as AsepriteSheet
    const [first] = Object.values(sheet.frames)
    const size = first!.sourceSize ?? first!.frame
    const { x, y } = sheet.meta.pivot!
    this.frames = horseFramesOf(sheet)
    for (const image of [this.body, this.front]) image.setTexture(key).setOrigin(x / size.w, y / size.h)
    if (this.taps) this.listen(this.taps)
    this.show()
  }

  /** Plays a cycle that way; the one on show goes on from where it is, also as the horse turns. */
  play(cycle: HorseCycle, facing: Facing): void {
    if (cycle !== this.cycle) {
      this.index = 0
      this.onFrameMs = 0
      this.loopsDone = 0
    } else if (facing === this.facing) return
    this.cycle = cycle
    this.facing = facing
    this.show()
  }

  /** Moves its cycle on; `pace` slower or quicker than drawn. */
  advance(deltaMs: number, pace = 1): void {
    this.hoofDown = false
    const frames = this.cycleFrames
    if (!frames) return
    const before = this.index
    this.onFrameMs += deltaMs * pace
    while (this.onFrameMs >= frames[this.index]!.durationMs) {
      this.onFrameMs -= frames[this.index]!.durationMs
      this.index = (this.index + 1) % frames.length
      if (this.index === 0) this.loopsDone++
      if (frames[this.index]!.hoof) this.hoofDown = true
    }
    if (this.index !== before) this.show()
  }

  /** How many times the cycle on show came round. */
  get loops(): number {
    return this.loopsDone
  }

  /** The place in its cycle of the frame on show. */
  get step(): number {
    return this.index
  }

  /** A hoof came down as it last moved on. */
  get hoofLanded(): boolean {
    return this.hoofDown
  }

  /** Where the rider sits now, from its foot (px); undefined until it is on show. */
  get saddle(): Vec2 | undefined {
    return this.cycleFrames?.[this.index]?.saddle
  }

  get facingNow(): Facing {
    return this.facing
  }

  /** Stands it on the map, `lift` px off the ground: its shadow stays there. */
  place({ x, y, depth }: Stand, lift = 0): void {
    this.body.setPosition(x, y - lift)
    this.front.setPosition(x, y - lift)
    if (this.body.depth !== depth) {
      this.body.setDepth(depth)
      this.front.setDepth(depth + 2 * RIDING_DEPTH_STEP)
    }
    this.shadow.follow(y)
  }

  /** Where a finger finds it, round its foot (px): a horse is thin at the legs, and may move. */
  takeTaps(area: TapArea): void {
    if (this.taps === area) return
    this.taps = area
    if (this.frames) this.listen(area)
  }

  /** Whether a finger here (world px) is on it, though something stands before it. */
  isUnder({ x, y }: Vec2): boolean {
    if (!this.taps) return false
    const { halfWidth, height, below } = this.taps
    return Math.abs(x - this.body.x) <= halfWidth && y >= this.body.y - height && y <= this.body.y + below
  }

  /** Nobody taps it any more. */
  stopTaps(): void {
    this.taps = undefined
    this.body.disableInteractive()
  }

  private listen({ halfWidth, height, below }: TapArea): void {
    const { displayOriginX: x, displayOriginY: y } = this.body
    const box = new Phaser.Geom.Rectangle(x - halfWidth, y - height, 2 * halfWidth, height + below)
    if (this.body.input) this.body.input.hitArea = box
    else this.body.setInteractive(box, Phaser.Geom.Rectangle.Contains)
  }

  /** Grows or shrinks it from its feet, with a rider who comes or goes. */
  scaleTo(scale: number): void {
    this.body.setScale(scale)
    this.front.setScale(scale)
    this.shadow.scaleFoot(scale * HORSE_SHADOW_SCALE)
  }

  /** Fades it, its shadow under it all the same: it is gone the next moment. */
  setAlpha(alpha: number): void {
    this.body.setAlpha(alpha)
  }

  /** Whether somebody sits on it: what passes in front of them is drawn. */
  carry(rider: boolean): void {
    if (rider === this.carries) return
    this.carries = rider
    this.show()
  }

  setVisible(visible: boolean): void {
    if (visible === this.shown) return
    this.shown = visible
    this.show()
    this.shadow.follow()
  }

  destroy(): void {
    this.gone = true
    this.shadow.destroy()
    this.body.destroy()
    this.front.destroy()
    this.release?.()
  }

  private get cycleFrames(): readonly HorseFrame[] | undefined {
    return this.frames?.of(this.cycle, this.facing)
  }

  private show(): void {
    const frame = this.cycleFrames?.[this.index]
    if (!frame) return
    this.body.setFrame(frame.name).setVisible(this.shown)
    const front = this.carries ? frame.front : undefined
    if (front) this.front.setFrame(front)
    this.front.setVisible(this.shown && front !== undefined)
  }
}
