import { CAUSO_MEMORY, flagCauso } from '../causoMemories'
import { hasGuardDog } from '../layout/doghouse'
import type { PlayerDoc } from '../player/PlayerDoc'
import { meetsCausoRequirements } from '../player/causo'
import { tellRehearsal } from './rehearsal'

export const DOG_STORY = {
  clue: 'casinha:pista',
  dug: 'casinha:terra',
  lines: [
    'Fiz duas plaquinhas praquela casinha, sô. Preguei uma. A outra o danado levou nos dentes.',
    'Faz um cafuné nele. Se ele cavucar, levanta a casinha pra espiar por baixo!',
  ],
} as const

export function dogStoryStage(doc: PlayerDoc) {
  if (!hasGuardDog(doc) || !doc.dogName || doc.story.seen.includes(CAUSO_MEMORY.cao)) return
  if (!meetsCausoRequirements(doc, { seen: [DOG_STORY.clue] })) return 'talk'
  return doc.story.seen.includes(DOG_STORY.dug) ? 'lift' : 'pet'
}

/** Consume only one line per conversation. The invitation has priority, not the entire dance. */
export function cedinhoStory(doc: PlayerDoc) {
  if (tellRehearsal(doc)) return 'dance'
  if (dogStoryStage(doc) !== 'talk') return
  doc.story.seen.push(DOG_STORY.clue)
  return 'dog'
}

export function digForPlaque(doc: PlayerDoc) {
  if (dogStoryStage(doc) !== 'pet' || doc.energy.sleep) return false
  doc.story.seen.push(DOG_STORY.dug)
  return true
}

export function uncoverPlaque(doc: PlayerDoc, name: string) {
  if (dogStoryStage(doc) !== 'lift' || doc.energy.sleep || !name) return false
  doc.story.seen.push(CAUSO_MEMORY.cao)
  doc.story.dogPlaque = name
  flagCauso(doc, 'cao')
  return true
}
