import type { NpcView, Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { ANA_SHOP } from '../constants/anaShop'
import { addSheetAnimations, PLAY_ONCE, type AsepriteSheet } from '../entities/asepriteSheet'
import { CharacterSheets } from '../entities/characterSheets'

const { polishKey, polishCycle, chestX, idleMs } = ANA_SHOP.medals

/** A walker paused beside the player is still away from her stall. */
export function canPolish(view: NpcView, post: Vec2 | undefined): boolean {
  return (
    !!post &&
    view.outside &&
    !view.moving &&
    Math.hypot(view.x - post.x, view.y - post.y) <= ANA_SHOP.medals.postSlackTiles &&
    chestX[view.facing] !== undefined
  )
}

/** Only Ana borrows a second sheet. Play on her own sprite so taps, lighting and depth still follow her. */
export class AnaPolish {
  private next: number
  private pivot?: Vec2
  private playing?: { tag: string; idle: string; x: number; y: number }
  private readonly reduced = window.matchMedia('(prefers-reduced-motion: reduce)')

  constructor(
    private readonly sprite: Phaser.GameObjects.Sprite,
    private readonly post: Vec2 | undefined,
    now: number,
  ) {
    this.next = now + idleMs
    void this.load()
  }

  private async load(): Promise<void> {
    const { sprite } = this
    const scene = sprite.scene
    // The idle flourish is optional. A failed load keeps the ordinary glint.
    const release = await CharacterSheets.of(scene)
      .acquire(scene, [polishKey])
      .catch(() => undefined)
    if (!release) return
    if (!sprite.active) return release()
    sprite.once('destroy', release)
    const sheet = scene.cache.json.get(polishKey) as AsepriteSheet
    addSheetAnimations(sprite, polishKey, sheet)
    this.pivot = sheet.meta.pivot
  }

  /** Called after RemoteFigure.draw, which may already have switched to a walk or a different facing. */
  update(view: NpcView, busy: boolean, now: number): boolean {
    const { sprite, playing } = this
    if (!playing && now < this.next) return false
    const eligible = !busy && !this.reduced.matches && sprite.visible && canPolish(view, this.post)
    if (playing) {
      const current = sprite.anims.currentAnim?.key === playing.tag
      if (eligible && current && sprite.anims.isPlaying) return false
      this.restore()
      return eligible && current
    }
    this.next = now + idleMs
    if (!eligible) return false
    const tag = polishCycle + '-' + view.facing
    const idle = sprite.anims.currentAnim?.key
    if (!idle || !this.pivot || !sprite.anims.exists(tag)) return true
    this.playing = { tag, idle, x: sprite.originX, y: sprite.originY }
    sprite.play({ key: tag, repeat: PLAY_ONCE })
    sprite.setOrigin(this.pivot.x / sprite.width, this.pivot.y / sprite.height)
    return false
  }

  cheer(now: number): void {
    this.restore()
    this.next = now + idleMs
  }

  private restore(): void {
    const { sprite, playing } = this
    if (!playing) return
    if (sprite.anims.currentAnim?.key === playing.tag) sprite.play(playing.idle)
    sprite.setOrigin(playing.x, playing.y)
    this.playing = undefined
  }
}
