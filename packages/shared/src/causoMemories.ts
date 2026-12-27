import type { PlayerDoc } from './player/PlayerDoc'

/** Persisted IDs are save data. List permanent beats in order; live actions (a tap,
 * a rhythm, a sighting) still belong to the room that can verify them. */
export const CAUSOS = {
  'raio-de-sorte': { steps: [], ending: 'tempo:raio', replay: true },
  lobo: { steps: ['coreto:bilhete', 'coreto:ensaio'], ending: 'coreto:laco', replay: false },
  cao: { steps: ['casinha:pista', 'casinha:terra'], ending: 'casinha:placa', replay: false },
  saci: { steps: [], ending: 'saci:gorro', replay: false },
  pandora: { steps: ['pandora:ponte', 'pandora:cardume'], ending: 'pandora:pesagem', replay: false },
  cida: { steps: ['cida:serra:pista', 'cida:serra:parede'], ending: 'cida:serra:lembranca', replay: false },
  bilu: { steps: ['morro:vi-bilu'], ending: 'morro:plantar-chuva', replay: true },
  sino: { steps: ['fonte:badalada', 'fonte:pista', 'fonte:reflexo'], ending: 'fonte:lembranca', replay: false },
} as const
export type CausoId = keyof typeof CAUSOS
type CausoBeat<K extends CausoId> = (typeof CAUSOS)[K]['steps'][number] | (typeof CAUSOS)[K]['ending']

const ids = Object.keys(CAUSOS) as CausoId[]
export const CAUSO_MEMORY = Object.fromEntries(ids.map((id) => [id, CAUSOS[id].ending])) as {
  [K in CausoId]: (typeof CAUSOS)[K]['ending']
}
const byEnding = new Map<string, CausoId>(ids.map((id) => [CAUSO_MEMORY[id], id]))

/** A completed old save can lack the introductory beats. Never grant a second ending. */
export function nextCausoBeat(seen: readonly string[], id: CausoId) {
  const { steps, ending } = CAUSOS[id]
  if (seen.includes(ending)) return
  return steps.find((step) => !seen.includes(step)) ?? ending
}

export function advanceCauso<K extends CausoId>(doc: PlayerDoc, id: K, beat: CausoBeat<K>): boolean {
  if (nextCausoBeat(doc.story.seen, id) !== beat) return false
  doc.story.seen.push(beat)
  if (beat === CAUSOS[id].ending) {
    const unread = (doc.story.unreadCausos ??= [])
    if (!unread.includes(id)) unread.push(id)
  }
  return true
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
