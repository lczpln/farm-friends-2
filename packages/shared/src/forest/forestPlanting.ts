import type { Ground } from '../ground/Ground'
import type { GameMap, MapPiece } from '../maps/GameMap'
import { cellOf, cellsOfPiece, type Cell } from '../wilds/growthGround'
import { areTreesTooClose } from '../wilds/treePlanting'
import { pieceAt } from '../wilds/wildCollision'
import { FreeGrass } from '../wilds/wildGrowth'
import { TREE_SEED_TREE } from '../wilds/wildSheets'
import { wildSpotsOf, type WildSpots } from '../wilds/wildSpots'

/** A tree planted on the Morro's open grass, by its foot (tiles). */
export interface PlantedPlace {
  id: number
  u: number
  v: number
}

/** A seed goes in the middle of its cell. */
const CELL_MIDDLE = 0.5

/**
 * Where a tree seed can go on the Morro (#320, Lucas 2026-12-25: open grass too): the farm's rule for grass (#150), and
 * the hill's own places whose tree is gone, which stand closer together than that rule lets trees be planted.
 */
export class ForestGround {
  readonly spots: WildSpots
  private readonly template: MapPiece
  private readonly roots: { id: number; foot: Cell; cells: Cell[] }[]

  constructor(
    map: GameMap,
    private readonly ground: Ground,
  ) {
    this.spots = wildSpotsOf(map)
    const template = this.spots.templateOf(TREE_SEED_TREE)
    if (!template) throw new Error('The Morro has no small tree to take a footprint from')
    this.template = template
    this.roots = map.pieces
      .filter((piece) => this.spots.get(piece.id))
      .map((piece) => ({
        id: piece.id,
        foot: cellOf(piece.position.x, piece.position.y),
        cells: cellsOfPiece(piece),
      }))
  }

  /** A planted tree as a map piece, with a grown tree's footprint from the day the seed goes in (as the hill's own). */
  pieceOf(tree: PlantedPlace, frame: string = TREE_SEED_TREE): MapPiece {
    return { ...pieceAt(this.template, tree), id: tree.id, piece: frame }
  }

  /** Whether a tree planted beside this empty place of the hill took its room. */
  isCrowded(rootId: number, planted: readonly PlantedPlace[]): boolean {
    const root = this.roots.find(({ id }) => id === rootId)
    return root !== undefined && planted.some((tree) => areTreesTooClose(cellOf(tree.u, tree.v), root.foot))
  }

  /** Every cell a seed can go in now. `isEmpty` says which of the hill's own places have no tree, stump or seed. */
  plantableCells(isEmpty: (rootId: number) => boolean, planted: readonly PlantedPlace[]): Cell[] {
    const growth = this.spots.growth
    if (!growth) return []
    const grass = new FreeGrass(growth, this.ground, [])
    const trees = planted.map((tree) => cellOf(tree.u, tree.v))
    for (const tree of planted) grass.takeAll(cellsOfPiece(this.pieceOf(tree)))
    const cells: Cell[] = []
    for (const { id, foot, cells: taken } of this.roots) {
      if (!isEmpty(id)) {
        grass.takeAll(taken)
        trees.push(foot)
      } else if (!this.isCrowded(id, planted)) cells.push(foot)
    }
    const places = new Set(cells.map(({ u, v }) => `${u},${v}`))
    for (const { foot } of grass.spotsFor(this.template, (cell) => !trees.some((t) => areTreesTooClose(t, cell)))) {
      if (!places.has(`${foot.u},${foot.v}`)) cells.push(foot)
    }
    return cells
  }
}

/** The foot of a tree planted in a cell. */
export function plantedFootOf({ u, v }: Cell): { u: number; v: number } {
  return { u: u + CELL_MIDDLE, v: v + CELL_MIDDLE }
}
