import { NPC_LINES, VILLAGE_NPCS } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { VILLAGE_NPC_VOICE } from '../constants/audio'
import { NPC_HOME_PIECE } from '../constants/village'
import { npcLine } from './npcLine'

describe('Ana in the village', () => {
  it('has her own home and speaks higher and faster than Tia', () => {
    expect(NPC_HOME_PIECE['casa-ana']).toBe('ana')
    expect(VILLAGE_NPCS.ana.name).toBe('Ana')
    expect(NPC_LINES.ana.join(' ')).toContain('Pancho, Pantufa e Pandora')
    expect(VILLAGE_NPC_VOICE.ana.id).toBe(VILLAGE_NPC_VOICE.lurdinha.id)
    expect(VILLAGE_NPC_VOICE.ana.semitones).toBe(3)
    expect(VILLAGE_NPC_VOICE.ana.speed).toBeGreaterThan(1)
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
