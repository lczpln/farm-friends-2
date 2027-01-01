import type { WorldBounds } from './worldBounds'
import { sharedArea } from './viewWindow'

/** The size of a block (px). */
export interface BlockSize {
  width: number
  height: number
}

/**
 * Which parts of a wide picture have something in them, in coarse blocks: the water of a map, its ground shadows, the
 * dark edges of the screen. What is wide and mostly empty is drawn only there, as a phone pays for every px it goes
 * over, an empty one too.
 */
export class FilledBlocks {
  private readonly columns: number
  private readonly rows: number
  /** Whether each block has something in it, column by column. */
  private readonly filled: boolean[]

  constructor(
    private readonly area: WorldBounds,
    private readonly block: BlockSize,
  ) {
    this.columns = Math.ceil(area.width / block.width)
    this.rows = Math.ceil(area.height / block.height)
    this.filled = new Array<boolean>(this.columns * this.rows).fill(false)
  }

  clear(): void {
    this.filled.fill(false)
  }

  /** Something lies here: every block it touches is filled. What is out of the area counts for nothing. */
  fill(x: number, y: number, width: number, height: number): void {
    const { block, area, columns, rows } = this
    const lastColumn = blocksEnd(x + width - area.x, block.width, columns)
    const firstRow = blocksStart(y - area.y, block.height)
    const lastRow = blocksEnd(y + height - area.y, block.height, rows)
    for (let column = blocksStart(x - area.x, block.width); column < lastColumn; column++)
      for (let row = firstRow; row < lastRow; row++) this.filled[column * rows + row] = true
  }

  /** The parts of `view` with something in them, none over another: every run of filled blocks down each column. */
  within(view: WorldBounds): WorldBounds[] {
    const { block, area, columns, rows } = this
    const parts: WorldBounds[] = []
    const lastColumn = blocksEnd(view.x + view.width - area.x, block.width, columns)
    const firstRow = blocksStart(view.y - area.y, block.height)
    const lastRow = blocksEnd(view.y + view.height - area.y, block.height, rows)
    for (let column = blocksStart(view.x - area.x, block.width); column < lastColumn; column++)
      for (let row = firstRow; row < lastRow; row++) {
        const from = row
        while (row < lastRow && this.filled[column * rows + row]) row++
        const part = row > from && sharedArea(view, this.runOf(column, from, row))
        if (part) parts.push(part)
      }
    return parts
  }

  private runOf(column: number, from: number, to: number): WorldBounds {
    const { width, height } = this.block
    const { x, y } = this.area
    return { x: x + column * width, y: y + from * height, width, height: (to - from) * height }
  }
}

/** The block a stretch starts in, and the one past its end, `px` from the area's edge. */
const blocksStart = (px: number, size: number): number => Math.max(0, Math.floor(px / size))
const blocksEnd = (px: number, size: number, count: number): number => Math.min(count, Math.ceil(px / size))
