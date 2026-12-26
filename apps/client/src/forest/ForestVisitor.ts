import { atDensity, FOREST_PEEK_SIDE } from '@ff2/shared'
import type Phaser from 'phaser'
import type { AsepriteSheet } from '../entities/asepriteSheet'
import { CharacterSheets } from '../entities/characterSheets'
import { FigureShadow } from '../entities/FigureShadow'

const KEY = 'personagem_et-bilu'
const RETRY_MS = 5000
const STEP_OUT_MS = 450
const DUCK_MS = 250
const REACH = atDensity(5)
const BEHIND = atDensity(1)
// The first six poses take the visitor out of hiding. The next four are the eyelids.
const OPEN = 5
const BLINK = [6, 7, 8, 9]
const WATCH_MS = 3200

/** One silent background figure. It is never a map piece, a tap target or an obstacle. */
export class ForestVisitor {
  private sprite?: Phaser.GameObjects.Sprite
  private shadow?: FigureShadow
  private loading = false
  private retryAt = 0
  private disposed = false
  private amount = 0
  private readonly reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  private blinkEnds: number[] = []

  constructor(private scene: Phaser.Scene) {
    scene.events.once('shutdown', () => {
      this.disposed = true
    })
  }

  private async load(): Promise<void> {
    this.loading = true
    const release = await CharacterSheets.of(this.scene)
      .acquire(this.scene, [KEY])
      .catch(() => undefined)
    this.loading = false
    if (this.disposed) return release?.()
    if (!release) {
      this.retryAt = performance.now() + RETRY_MS
      return
    }
    const sheet = this.scene.cache.json.get(KEY) as AsepriteSheet
    const pivot = sheet.meta.pivot!
    let elapsed = 0
    this.blinkEnds = BLINK.map((i) => (elapsed += sheet.frames['espiar-down ' + i]!.duration))
    const sprite = this.scene.add.sprite(0, 0, KEY, 'espiar-down 0').setVisible(false)
    sprite.setOrigin(pivot.x / sprite.width, pivot.y / sprite.height)
    sprite.once('destroy', release)
    this.sprite = sprite
    this.shadow = new FigureShadow(this.scene, sprite)
    this.shadow.scaleFoot(0.8)
    this.shadow.follow()
  }

  /** A seat in recovery or a trunk that just fell never leaves a floating face in the clearing. */
  clear(): void {
    this.amount = 0
    if (!this.sprite?.visible) return
    this.sprite.setVisible(false)
    this.shadow?.follow()
  }

  update(tree: Phaser.GameObjects.Image, id: number, hidden: boolean, now: number, deltaMs: number): void {
    const side = FOREST_PEEK_SIDE[id]
    if (!side || !tree.visible) return this.clear()
    if (!this.sprite) {
      if (!this.loading && !hidden && performance.now() >= this.retryAt) void this.load()
      return
    }
    const step = hidden ? -deltaMs / DUCK_MS : deltaMs / STEP_OUT_MS
    this.amount = this.reduced.matches ? Number(!hidden) : Math.min(1, Math.max(0, this.amount + step))
    if (this.amount === 0) return this.clear()
    const tag = side === 'left' ? 'espiar-left ' : 'espiar-down '
    const blink = this.blinkEnds.findIndex((end) => now % WATCH_MS < end)
    const pose = this.amount < 1 ? Math.floor(this.amount * OPEN) : (BLINK[blink] ?? OPEN)
    const { sprite } = this
    const frame = tag + pose
    if (sprite.frame.name !== frame) sprite.setFrame(frame)
    const depth = tree.depth - BEHIND
    if (sprite.depth !== depth) sprite.setDepth(depth)
    const reach = Math.round(REACH * this.amount)
    sprite.setPosition(tree.x + (side === 'left' ? -reach : reach), tree.y - BEHIND).setVisible(true)
    this.shadow?.follow()
  }
}
