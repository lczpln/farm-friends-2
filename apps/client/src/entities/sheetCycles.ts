import type { AsepriteSheet } from './asepriteSheet'

/** The column of a layer sheet a bake takes, in sheet px (every row: one column per cycle frame). */
export interface SheetArea {
  x: number
  w: number
}

/** The cycle a tag belongs to: atelier names tags `<cycle>-<facing>`. */
const cycleOfTag = (tag: string) => tag.slice(0, tag.indexOf('-'))

/**
 * The part of a character sheet that holds these cycles (atelier lays each cycle's frames side by side, every
 * direction a row), as a sheet of its own: only their frames, tags and points, moved to start at the left edge, and
 * the sheet column they come from. Every cycle when `cycles` is undefined.
 */
export function sheetForCycles(
  sheet: AsepriteSheet,
  cycles: readonly string[] | undefined,
): { sheet: AsepriteSheet; area: SheetArea } {
  if (!cycles) return { sheet, area: { x: 0, w: sheet.meta.size.w } }
  const names = Object.keys(sheet.frames)
  const tags = sheet.meta.frameTags.filter((tag) => cycles.includes(cycleOfTag(tag.name)))
  const kept = new Set<number>()
  for (const tag of tags) for (let i = tag.from; i <= tag.to; i++) kept.add(i)
  if (kept.size === 0) throw new Error(`the sheet has none of the cycles ${cycles.join(', ')}`)
  let left = Number.POSITIVE_INFINITY
  let right = 0
  for (const i of kept) {
    const { frame } = sheet.frames[names[i]!]!
    left = Math.min(left, frame.x)
    right = Math.max(right, frame.x + frame.w)
  }

  // Old frame index -> new one, keeping the sheet's order.
  const renumber = new Map<number, number>()
  const frames: AsepriteSheet['frames'] = {}
  names.forEach((name, i) => {
    if (!kept.has(i)) return
    renumber.set(i, renumber.size)
    const entry = sheet.frames[name]!
    frames[name] = { ...entry, frame: { ...entry.frame, x: entry.frame.x - left } }
  })
  const moved = (i: number) => renumber.get(i)!
  return {
    sheet: {
      frames,
      meta: {
        ...sheet.meta,
        size: { w: right - left, h: sheet.meta.size.h },
        frameTags: tags.map((tag) => ({ ...tag, from: moved(tag.from), to: moved(tag.to) })),
        points: sheet.meta.points?.filter((p) => kept.has(p.frame)).map((p) => ({ ...p, frame: moved(p.frame) })),
        events: sheet.meta.events?.filter((e) => kept.has(e.frame)).map((e) => ({ ...e, frame: moved(e.frame) })),
      },
    },
    area: { x: left, w: right - left },
  }
}
