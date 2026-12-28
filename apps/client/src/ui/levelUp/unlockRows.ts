/** Keep the medal at its usual height if the last tag fits. Raise it before scaling the rows down. */
export function fitUnlockStack(height: number, preferredY: number, minY: number, reserved: number, rowsHeight: number) {
  const room = Math.max(0, height - reserved - minY)
  const scale = rowsHeight > room ? room / rowsHeight : 1
  const y = Math.round(Math.min(preferredY, Math.max(minY, height - reserved - rowsHeight * scale)))
  return { y, scale }
}

/** Where one unlock rests: x from the rows' middle, and its row (0 first). */
export interface UnlockPlace {
  x: number
  row: number
}

/**
 * Lays the unlocks out in rows under the title by their widths (#140: three tags did not fit one row on a phone).
 * Neighbours' middles stay at least `gap` apart and their tags `spacing` apart; a row takes unlocks while it fits
 * `room`, then the next one starts a new row. Each row is centred on 0.
 */
export function unlockRows(widths: readonly number[], room: number, gap: number, spacing: number): UnlockPlace[] {
  const rows: number[][] = []
  for (let i = 0; i < widths.length; i++) {
    const row = rows.at(-1)
    if (row && rowWidth(widths, [...row, i], gap, spacing) <= room) row.push(i)
    else rows.push([i])
  }
  return rows.flatMap((members, row) => {
    const middles = [0]
    for (let k = 1; k < members.length; k++) {
      middles.push(middles[k - 1]! + between(widths[members[k - 1]!]!, widths[members[k]!]!, gap, spacing))
    }
    const shift = middles.at(-1)! / 2
    return middles.map((middle) => ({ x: Math.round(middle - shift), row }))
  })
}

/** How far apart two neighbours' middles stand. */
function between(left: number, right: number, gap: number, spacing: number): number {
  return Math.max(gap, (left + right) / 2 + spacing)
}

/** A row's width from its first unlock's left edge to its last one's right edge. */
function rowWidth(widths: readonly number[], members: readonly number[], gap: number, spacing: number): number {
  let width = (widths[members[0]!]! + widths[members.at(-1)!]!) / 2
  for (let k = 1; k < members.length; k++)
    width += between(widths[members[k - 1]!]!, widths[members[k]!]!, gap, spacing)
  return width
}
