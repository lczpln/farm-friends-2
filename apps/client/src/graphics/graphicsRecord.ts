import { FIRST_GRAPHICS_LEVEL, GRAPHICS_LEVELS, type GraphicsLevel } from '../constants/graphics'
import type { GraphicsRecord } from './GraphicsJudge'

export const graphicsLevelOf = (text: unknown): GraphicsLevel | undefined =>
  GRAPHICS_LEVELS.find((level) => level === text)

/** What was kept on the device, read back safely: anything missing or broken starts anew. */
export function readGraphicsRecord(saved: string | null): GraphicsRecord {
  const record: GraphicsRecord = { level: FIRST_GRAPHICS_LEVEL, failed: {} }
  try {
    const data = JSON.parse(saved ?? '{}') as Partial<GraphicsRecord> | null
    record.level = graphicsLevelOf(data?.level) ?? record.level
    record.next = graphicsLevelOf(data?.next)
    for (const level of GRAPHICS_LEVELS) {
      const { times, until } = data?.failed?.[level] ?? {}
      if (Number.isFinite(times) && Number.isFinite(until)) record.failed[level] = { times: times!, until: until! }
    }
  } catch {
    // Kept by hand or cut short: as good as nothing.
  }
  return record
}
