import { CAUSO_MEMORY, CAUSOS, advanceCauso } from '../causoMemories'
import { hasGuardDog } from '../layout/doghouse'
import type { PlayerDoc } from '../player/PlayerDoc'
import { meetsCausoRequirements } from '../player/causo'

export const DOG_STORY = {
  clue: CAUSOS.cao.steps[0],
  dug: CAUSOS.cao.steps[1],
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

export function tellDogStory(doc: PlayerDoc) {
  return dogStoryStage(doc) === 'talk' && advanceCauso(doc, 'cao', DOG_STORY.clue)
}

export function digForPlaque(doc: PlayerDoc) {
  if (dogStoryStage(doc) !== 'pet' || doc.energy.sleep) return false
  return advanceCauso(doc, 'cao', DOG_STORY.dug)
}

export function uncoverPlaque(doc: PlayerDoc, name: string) {
  if (dogStoryStage(doc) !== 'lift' || doc.energy.sleep || !name) return false
  if (!advanceCauso(doc, 'cao', CAUSO_MEMORY.cao)) return false
  doc.story.dogPlaque = name
  return true
}
