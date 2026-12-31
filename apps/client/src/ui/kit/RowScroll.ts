import Phaser from 'phaser'
import { LIST_THUMB } from '../../constants/hud'
import type { ListRows } from '../menu/listRows'

/** Where the list's top left is on the screen now, or nothing while it is hidden. */
export type ListPlace = () => { x: number; y: number } | undefined

/** What the thumb slides along, in the thumb's own parent. */
export interface ThumbTrack {
  top: number
  height: number
}

/**
 * Scrolls a list by whole rows, by drag or wheel, only when it has more rows than show at once; a thumb says how far.
 * The list draws its own rows from `start` on, and gives the `thumb` it drew, and the `track` it slides along.
 */
export class RowScroll {
  /** The first row on show. */
  start = 0
  private total = 0
  private drag: { pointer: Phaser.Input.Pointer; first: number } | undefined

  constructor(
    scene: Phaser.Scene,
    /** Read at each touch, so a list may show more or fewer rows the next time it opens. */
    private readonly rows: ListRows,
    width: number,
    place: ListPlace,
    private readonly thumb: Phaser.GameObjects.Rectangle,
    private readonly track: ThumbTrack,
    /** Draws the rows from `start` on. */
    private readonly draw: () => void,
  ) {
    const inside = (p: Phaser.Input.Pointer) => {
      const at = place()
      const { visible, height: row } = rows
      return !!at && p.x >= at.x && p.x <= at.x + width && p.y >= at.y && p.y < at.y + row * visible
    }
    const down = (p: Phaser.Input.Pointer) => {
      this.drag = inside(p) ? { pointer: p, first: this.start } : undefined
    }
    const move = (p: Phaser.Input.Pointer) => {
      if (this.drag?.pointer === p && p.isDown)
        this.scrollTo(this.drag.first + Math.round((p.downY - p.y) / rows.height))
    }
    const wheel = (p: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => {
      if (inside(p)) this.scrollTo(this.start + Math.sign(dy))
    }
    // Until its list first shows, a thumb may not be in its sheet yet: it would lie loose on the map.
    thumb.setVisible(false)
    scene.input.on('pointerdown', down).on('pointermove', move).on('wheel', wheel)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
      scene.input.off('pointerdown', down).off('pointermove', move).off('wheel', wheel),
    )
  }

  /** Shows a list of `total` rows from row `start` on, as near as it goes. */
  show(total: number, start = 0): void {
    this.total = total
    this.scrollTo(start)
  }

  /** A hidden list lets go of the finger. */
  release(): void {
    this.drag = undefined
  }

  private scrollTo(index: number): void {
    const { total, thumb, track } = this
    const { visible } = this.rows
    this.start = Phaser.Math.Clamp(index, 0, Math.max(0, total - visible))
    thumb.setVisible(total > visible)
    if (total > visible) {
      const at = (row: number) => Math.round((track.height * row) / total)
      const from = at(this.start)
      thumb.setY(track.top + from).setDisplaySize(LIST_THUMB.width, at(this.start + visible) - from)
    }
    this.draw()
  }
}
