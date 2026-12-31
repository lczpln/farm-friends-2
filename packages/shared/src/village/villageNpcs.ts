import type { Facing } from '../iso/facing'
import { HOUR_MS, MINUTE_MS } from '../constants/time'
import { NPC } from '../npcs/npcs'

/**
 * The people of Vila do Sino (docs/design/village.md section 4). Each has a post in front of their door, a home they
 * go into at night, and one walk around the fair square a day. Where those are is in the village map (spawns named by
 * npcSpawn); when they are there is here.
 */
export const VILLAGE_NPC = {
  lurdinha: NPC.lurdinha,
  patricia: NPC.patricia,
  cida: NPC.cida,
  ana: NPC.ana,
  cedinho: NPC.cedinho,
  guilherme: NPC.guilherme,
} as const
export type VillageNpcId = (typeof VILLAGE_NPC)[keyof typeof VILLAGE_NPC]
export const VILLAGE_NPC_IDS: readonly VillageNpcId[] = Object.values(VILLAGE_NPC)

export function isVillageNpcId(value: unknown): value is VillageNpcId {
  return typeof value === 'string' && (VILLAGE_NPC_IDS as readonly string[]).includes(value)
}

/** Village hours (Lucas, 2026-12-07): the NPCs come out at the 5h bell and go home at 19h. */
export const VILLAGE_OPEN_MINUTE = (5 * HOUR_MS) / MINUTE_MS
export const VILLAGE_CLOSE_MINUTE = (19 * HOUR_MS) / MINUTE_MS

/** An NPC's day in the village; who they are is in `NPCS`. */
export interface VillageNpcDay {
  /** Which way they look at their post when nobody is near (toward the street or over their counter). */
  postFacing: Facing
  /** Brasília minute of the day their walk around the fair square starts; staggered so they rarely walk together. */
  strollMinute: number
}

export const VILLAGE_DAYS: Readonly<Record<VillageNpcId, VillageNpcDay>> = {
  // Patricia stays by the animals through closing time.
  patricia: { postFacing: 'down', strollMinute: VILLAGE_CLOSE_MINUTE },
  lurdinha: { postFacing: 'down-left', strollMinute: 12 * 60 + 30 },
  cida: { postFacing: 'down', strollMinute: 9 * 60 + 40 },
  ana: { postFacing: 'down', strollMinute: 14 * 60 + 20 },
  cedinho: { postFacing: 'down', strollMinute: 16 * 60 + 30 },
  guilherme: { postFacing: 'down', strollMinute: 11 * 60 },
}

/**
 * The village map's spawns for an NPC: where they stand by day (`posto`), the door they go in by (`casa`) and, for
 * Guilherme, where his horses come out to (`patio`).
 */
export type NpcSpot = 'posto' | 'casa' | 'loja' | 'patio'
export const npcSpawn = (npc: VillageNpcId, spot: NpcSpot): string => `npc-${npc}-${spot}`
/** The walk around the fair square: spawns `passeio-1`.. in order, a loop. */
export const STROLL_SPAWN_PREFIX = 'passeio-'
export const strollSpawn = (index: number): string => `${STROLL_SPAWN_PREFIX}${index + 1}`
