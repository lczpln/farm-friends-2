import { expect, it } from 'vitest'
import { VOICE_MUTES_MAX } from '../constants/voice'
import { setVoiceMute } from './voiceMutes'

it('mutes and unmutes one player, never oneself, dropping the oldest past the limit', () => {
  const doc = { id: 'me', voiceMutes: [] as string[] }
  expect(setVoiceMute(doc, 'rui', true)).toBe(true)
  expect(setVoiceMute(doc, 'rui', true)).toBe(false)
  expect(setVoiceMute(doc, 'me', true)).toBe(false)
  expect(doc.voiceMutes).toEqual(['rui'])
  for (let i = 0; i < VOICE_MUTES_MAX; i++) setVoiceMute(doc, `p${i}`, true)
  expect(doc.voiceMutes).toHaveLength(VOICE_MUTES_MAX)
  expect(doc.voiceMutes).not.toContain('rui')
  expect(setVoiceMute(doc, 'p1', false)).toBe(true)
  expect(doc.voiceMutes).not.toContain('p1')
})
