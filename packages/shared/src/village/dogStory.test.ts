import { expect, it } from 'vitest'
import { createPlayerDoc, defaultStarterLook } from '../index'
import { CAUSO_MEMORY, causoMemories } from '../causoMemories'
import { cedinhoStory, digForPlaque, dogStoryStage, DOG_STORY, uncoverPlaque } from './dogStory'
import { DANCE } from './rehearsal'

function farmer() {
  return createPlayerDoc({
    id: 'owner',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: 0,
  })
}

it('requires the repaired house, a dog name, a conversation and a pet in order, once per player', () => {
  const doc = farmer()
  doc.dogName = 'Pipoca'
  expect(cedinhoStory(doc)).toBeUndefined()
  doc.repairs.casinha = 1
  delete doc.dogName
  expect(cedinhoStory(doc)).toBeUndefined()
  doc.dogName = 'Pipoca'
  expect(digForPlaque(doc)).toBe(false)
  expect(cedinhoStory(doc)).toBe('dog')
  expect(uncoverPlaque(doc, 'Bia')).toBe(false)
  expect(digForPlaque(doc)).toBe(true)
  expect(digForPlaque(doc)).toBe(false)
  expect(causoMemories(doc)).toEqual([])
  expect(dogStoryStage(JSON.parse(JSON.stringify(doc)))).toBe('lift')
  expect(uncoverPlaque(doc, 'Bia')).toBe(true)
  doc.dogName = 'Pipocão'
  expect(cedinhoStory(doc)).toBeUndefined()
  expect(digForPlaque(doc)).toBe(false)
  expect(uncoverPlaque(doc, 'Outra')).toBe(false)
  expect(doc.story.dogPlaque).toBe('Bia')
  expect(causoMemories(doc)).toEqual(['cao'])
  expect(doc.story.unreadCausos).toEqual(['cao'])
})
it('prioritizes the wolf invitation but tells the dog story next without waiting for the dance', () => {
  const doc = farmer()
  doc.repairs.casinha = 1
  doc.dogName = 'Pipoca'
  doc.story.seen.push(DANCE.note)
  expect(cedinhoStory(doc)).toBe('dance')
  expect(doc.story.seen).not.toContain(DOG_STORY.clue)
  expect(doc.story.seen).toContain(DANCE.heard)
  expect(cedinhoStory(doc)).toBe('dog')
  expect(doc.story.seen).not.toContain(CAUSO_MEMORY.lobo)
  expect(doc.story.seen).toContain(DOG_STORY.clue)
  expect(cedinhoStory(doc)).toBeUndefined()
})
