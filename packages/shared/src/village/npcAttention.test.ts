import { describe, expect, it } from 'vitest'
import { vec2 } from '../iso/vector'
import { NpcAttention } from './npcAttention'
import { NPC_NOTICE_TILES, NPC_TALK_HOLD_MS, NPC_TALK_REACH_TILES } from './villageNpcs'

const npc = vec2(5, 5)

describe('who an NPC looks at', () => {
  it('is the nearest player who comes close, and nobody further away', () => {
    const attention = new NpcAttention()
    const near = vec2(5, 6)
    expect(attention.lookFrom(npc, [vec2(5, 6.5), near], 0)).toBe(near)
    expect(attention.lookFrom(npc, [vec2(5, 5 + NPC_NOTICE_TILES + 0.1)], 0)).toBeUndefined()
  })

  it('is whoever talks to them, from as far as one may talk and with others nearer, until the talk is over', () => {
    const attention = new NpcAttention()
    const bystander = vec2(5, 6)
    const talker = vec2(5 + NPC_TALK_REACH_TILES, 5)
    attention.talkTo(talker, 0)
    expect(attention.lookFrom(npc, [bystander, talker], 1)).toBe(talker)
    const walkedOn = vec2(talker.x + 0.6, talker.y)
    expect(attention.lookFrom(npc, [bystander, walkedOn], 2)).toBe(walkedOn)
    const further = vec2(walkedOn.x + 0.6, talker.y)
    expect(attention.lookFrom(npc, [bystander, further], 3)).toBe(further)
    expect(attention.lookFrom(npc, [bystander, further], NPC_TALK_HOLD_MS)).toBe(bystander)
  })

  it('goes back to who is near once the talker has left the map', () => {
    const attention = new NpcAttention()
    const bystander = vec2(5, 6)
    attention.talkTo(vec2(7.4, 5), 0)
    expect(attention.lookFrom(npc, [bystander], 1)).toBe(bystander)
  })
})
