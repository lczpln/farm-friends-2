import type { WildPlace } from '../player/PlayerDoc'

/**
 * A big wild tree a storm blew down (#305, art #308): the tree lies on the grass with its root plate standing up, one
 * frame per direction (Tiled cannot turn pieces). The trunk is the same map piece as the tree (its `wilds` key), lying
 * with its picture's foot at `at`; chopped up, it leaves the tree's stump at the root, which grows back as any stump.
 */
export interface FallenTreeLook {
  /** The atelier frame of the tree lying this way. */
  frame: string
  /** The way it falls on the farm grid: +u (down-right on screen) or +v (down-left). */
  fall: { u: number; v: number }
  /** Where the lying picture's foot is from the root (tiles), read off the exported frame's pivot and root plate. */
  footFromRoot: { u: number; v: number }
}

/** The two ways a tree can lie (the art has no others): toward +u and toward +v. */
export const FALLEN_TREES: readonly FallenTreeLook[] = [
  { frame: 'arvore-caida_desce-direita', fall: { u: 1, v: 0 }, footFromRoot: { u: 1.97, v: 0.34 } },
  { frame: 'arvore-caida_desce-esquerda', fall: { u: 0, v: 1 }, footFromRoot: { u: 0.48, v: 2.08 } },
]

const BY_FRAME: ReadonlyMap<string, FallenTreeLook> = new Map(FALLEN_TREES.map((look) => [look.frame, look]))

export function fallenTreeLookOf(frame: string): FallenTreeLook | undefined {
  return BY_FRAME.get(frame)
}

export function isFallenTree(frame: string | null): boolean {
  return frame !== null && BY_FRAME.has(frame)
}

/** Where a tree lying with its root at `root` has its picture's foot. */
export function fallenFootOf(look: FallenTreeLook, root: WildPlace): WildPlace {
  return { u: root.u + look.footFromRoot.u, v: root.v + look.footFromRoot.v }
}

/** Where the root of a tree lying with its picture's foot at `foot` is: its stump stands there once it is chopped. */
export function fallenRootOf(look: FallenTreeLook, foot: WildPlace): WildPlace {
  return { u: foot.u - look.footFromRoot.u, v: foot.v - look.footFromRoot.v }
}
