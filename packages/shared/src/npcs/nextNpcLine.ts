import { CEDINHO } from '../village/cedinhoLines'
import { nextGuilhermeLine } from '../village/guilhermeLines'
import { LURDINHA } from '../village/lurdinhaLines'
import { nextAnaLine, NPC_LINES, type TalkingNpcId } from '../village/npcLines'
import type { Storyteller, VillagerMoment } from '../village/storyteller'
import { WILSO } from '../brejo/wilsoLines'

/** Somebody asks an NPC for a word. */
export interface NpcLineAsk {
  /** The player's `story.seen`: what they heard is written in it. */
  seen: string[]
  now: number
  /** What goes on for the player now. */
  moments?: readonly VillagerMoment[]
  /** Ana's fishing tips instead of her chat. */
  tip?: boolean
  random?: () => number
}

const told =
  (by: Storyteller) =>
  ({ seen, now, moments = [] }: NpcLineAsk): number =>
    by.next(seen, now, moments)

/** The NPCs whose lines go on from where each player left them; the others say any of theirs. */
const IN_TURN: Partial<Record<TalkingNpcId, (ask: NpcLineAsk) => number>> = {
  ana: ({ seen, tip }) => nextAnaLine(seen, tip),
  cedinho: told(CEDINHO),
  guilherme: ({ seen }) => nextGuilhermeLine(seen),
  lurdinha: told(LURDINHA),
  wilso: told(WILSO),
}

/** What an NPC says next to a player: an index into their `NPC_LINES` (Ana's tips: `ANA_TIPS`). */
export function nextNpcLine(npc: TalkingNpcId, ask: NpcLineAsk): number {
  const { random = Math.random } = ask
  return IN_TURN[npc]?.(ask) ?? Math.floor(random() * NPC_LINES[npc].length)
}
