/** The rows a list shows at once, and how tall each is. */
export interface ListRows {
  visible: number
  height: number
}

/** As many rows of at least `minRow` as `room` holds, sharing all of it, so a list runs to the foot of its paper. */
export function listRows(room: number, minRow: number): ListRows {
  const visible = Math.max(1, Math.floor(room / minRow))
  return { visible, height: Math.floor(room / visible) }
}
