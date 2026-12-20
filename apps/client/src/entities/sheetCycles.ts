import { isFacing } from '@ff2/shared'
import type { AsepriteSheet } from './asepriteSheet'

/** The rectangle of a layer sheet a bake takes, in sheet px. */
export interface SheetArea {
  x: number
  y: number
  w: number
  h: number
}

/** Both cycle and direction may contain a hyphen, e.g. deitar-rede-down-left. */
function matchesCycle(tag: string, cycle: string) {
  return tag.startsWith(cycle + '-') && isFacing(tag.slice(cycle.length + 1))
}

/**
 * The part of a character sheet that holds these cycles (atelier lays each cycle's frames side by side, every
 * direction a row, in bands down the sheet), as a sheet of its own: only their frames, tags and points, moved to start
 * at the top left corner, and the rectangle they come from. Every cycle when `cycles` is undefined. A doll that plays
 * few cycles bakes only their rectangle (a village NPC's walk and idle are a fraction of the whole sheet).
 */
export function sheetForCycles(
  sheet: AsepriteSheet,
  cycles: readonly string[] | undefined,
): { sheet: AsepriteSheet; area: SheetArea } {
  if (!cycles) return { sheet, area: { x: 0, y: 0, w: sheet.meta.size.w, h: sheet.meta.size.h } }
  const names = Object.keys(sheet.frames)
  const tags = sheet.meta.frameTags.filter((tag) => cycles.some((cycle) => matchesCycle(tag.name, cycle)))
  const kept = new Set<number>()
  for (const tag of tags) for (let i = tag.from; i <= tag.to; i++) kept.add(i)
  if (kept.size === 0) throw new Error(`the sheet has none of the cycles ${cycles.join(', ')}`)
  let left = Number.POSITIVE_INFINITY
  let top = Number.POSITIVE_INFINITY
  let right = 0
  let bottom = 0
  for (const i of kept) {
    const { frame } = sheet.frames[names[i]!]!
    left = Math.min(left, frame.x)
    top = Math.min(top, frame.y)
    right = Math.max(right, frame.x + frame.w)
    bottom = Math.max(bottom, frame.y + frame.h)
  }

  // Old frame index -> new one, keeping the sheet's order.
  const renumber = new Map<number, number>()
  const frames: AsepriteSheet['frames'] = {}
  names.forEach((name, i) => {
    if (!kept.has(i)) return
    renumber.set(i, renumber.size)
    const entry = sheet.frames[name]!
    frames[name] = { ...entry, frame: { ...entry.frame, x: entry.frame.x - left, y: entry.frame.y - top } }
  })
  const moved = (i: number) => renumber.get(i)!
  return {
    sheet: {
      frames,
      meta: {
        ...sheet.meta,
        size: { w: right - left, h: bottom - top },
        frameTags: tags.map((tag) => ({ ...tag, from: moved(tag.from), to: moved(tag.to) })),
        points: sheet.meta.points?.filter((p) => kept.has(p.frame)).map((p) => ({ ...p, frame: moved(p.frame) })),
        events: sheet.meta.events?.filter((e) => kept.has(e.frame)).map((e) => ({ ...e, frame: moved(e.frame) })),
      },
    },
    area: { x: left, y: top, w: right - left, h: bottom - top },
  }
}
