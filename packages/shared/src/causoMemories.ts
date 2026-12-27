import { FOREST_RAIN_SKETCH } from './forest/morro'
import { FORGE_ECHO } from './mine/forgeEcho'
import type { PlayerDoc } from './player/PlayerDoc'
import { PANDORA } from './village/npcLines'

/** Only the final beat earns an album entry. Older stories already have that beat in the saved doc. */
export const CAUSO_MEMORY = {
  lobo: 'coreto:laco',
  cao: 'casinha:placa',
  saci: 'saci:gorro',
  pandora: PANDORA.told,
  cida: FORGE_ECHO.told,
  bilu: FOREST_RAIN_SKETCH,
} as const

export type CausoId = keyof typeof CAUSO_MEMORY

const byEnding = new Map<string, CausoId>()
for (const id of Object.keys(CAUSO_MEMORY) as CausoId[]) byEnding.set(CAUSO_MEMORY[id], id)

/** Called only when the room awards the ending. The ending remains the source of truth. */
export function flagCauso(doc: PlayerDoc, id: CausoId): void {
  const unread = (doc.story.unreadCausos ??= [])
  if (!unread.includes(id)) unread.push(id)
}

/** Only the owner's own unlocked unread page can change, regardless of the map they are on. */
export function readCauso(doc: PlayerDoc, value: unknown): boolean {
  const unread = doc.story.unreadCausos
  if (!unread) return false
  const page = unread.find((id) => id === value)
  if (!page || !doc.story.seen.includes(CAUSO_MEMORY[page])) return false
  doc.story.unreadCausos = unread.filter((id) => id !== page)
  return true
}

/** Keep discovery order without another persisted list or a PlayerDoc migration. */
export function causoMemories(doc: PlayerDoc): readonly CausoId[] {
  const memories: CausoId[] = []
  for (const beat of doc.story.seen) {
    const id = byEnding.get(beat)
    if (id && !memories.includes(id)) memories.push(id)
  }
  return memories
}
