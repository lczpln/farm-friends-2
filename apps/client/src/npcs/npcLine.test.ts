import { NPC_LINES, NPCS } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { NPC_VOICES } from '../constants/npcs'
import { NPC_HOME_PIECE } from '../constants/village'
import { npcLine } from './npcLine'

describe('Ana in the village', () => {
  it('has her own home and speaks higher and faster than Tia', () => {
    expect(NPC_HOME_PIECE['casa-ana']).toBe('ana')
    expect(NPCS.ana.name).toBe('Ana')
    expect(NPC_LINES.ana.join(' ')).toContain('Pancho, Pantufa e Pandora')
    expect(NPC_VOICES.ana.id).toBe(NPC_VOICES.lurdinha.id)
    expect(NPC_VOICES.ana.semitones).toBe(3)
    expect(NPC_VOICES.ana.speed).toBeGreaterThan(1)
  })

  it.each([
    ['homem', 'primo', 'sobrinho'],
    ['mulher', 'prima', 'sobrinha'],
  ] as const)('addresses the %s character by kinship', (body, cousin, nephew) => {
    const invitation = NPC_LINES.ana.find((line) => line.includes('pescar, {primo}'))!
    expect(npcLine(invitation, body)).toContain(`pescar, ${cousin}?`)
    expect(npcLine(NPC_LINES.cedinho[0]!, body)).toContain(`Ô, ${nephew}!`)
  })
})
