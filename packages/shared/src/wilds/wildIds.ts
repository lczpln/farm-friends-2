/**
 * Keys of the doc's `wilds`: a map piece's Tiled object id, or, for a thing that grew by itself on free grass (#147),
 * an id from this one up (Tiled ids of a farm map stay far below it).
 */
export const GROWN_WILD_FIRST_ID = 100_000

/** Whether a `wilds` key names a thing that grew by itself (it has no map piece). */
export function isGrownWildId(id: number): boolean {
  return id >= GROWN_WILD_FIRST_ID
}
