/**
 * The next of a villager's lines for one player, kept as a single marker (`prefix` + the line's id) in their
 * `story.seen`. After the last line it goes on from `restart`, so what comes before is told only once.
 */
export function nextInTurn(
  seen: string[],
  prefix: string,
  lines: readonly (readonly [id: string, text: string])[],
  restart: number,
): number {
  const marker = seen.findIndex((id) => id.startsWith(prefix))
  const last = seen[marker]?.slice(prefix.length)
  const next = lines.findIndex(([id]) => id === last) + 1
  const index = next < lines.length ? next : restart
  seen[marker < 0 ? seen.length : marker] = prefix + lines[index]![0]
  return index
}
