import { cidaMemory } from '../mine/forgeEcho'
import type { NpcSaidReply } from '../net/worldRoomProtocol'
import type { PlayerDoc } from '../player/PlayerDoc'
import { tellDogStory } from './dogStory'
import { fountainReply } from './fountainStory'
import { pandoraReply } from './npcLines'
import { tellRehearsal } from './rehearsal'
import type { VillageNpcId } from './villageNpcs'

type Offer = (doc: PlayerDoc, normal: string[], donated: number) => Partial<NpcSaidReply> | undefined

/** First match wins. Never advance two stories or consume an ordinary line for the same greeting. */
const priority: Partial<Record<VillageNpcId, Offer[]>> = {
  cedinho: [
    (doc) => (tellRehearsal(doc) ? { cedinhoRehearsal: true, doc } : undefined),
    (doc) => (tellDogStory(doc) ? { dogClue: true } : undefined),
  ],
  cida: [
    (doc) => {
      const memory = cidaMemory(doc)
      if (memory) return { cidaMemory: memory }
    },
  ],
  ana: [
    (doc, normal) => {
      const line = pandoraReply(doc, normal)
      if (line === 'ending') return { pandoraEnding: true }
      if (typeof line === 'number') return { line }
    },
  ],
  lurdinha: [
    (doc, _, donated) => {
      const fountain = fountainReply(doc, donated)
      if (fountain) return { fountain }
    },
  ],
}

export function taleReply(npc: VillageNpcId, doc: PlayerDoc, normal: string[], donated: number) {
  for (const offer of priority[npc] ?? []) {
    const reply = offer(doc, normal, donated)
    if (reply) return reply
  }
}
