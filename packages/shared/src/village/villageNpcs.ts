import { PATRICIA_LOOK } from './patricia'
import type { CharacterLook } from '../account/characterLook'
import type { Facing } from '../iso/facing'
import { HOUR_MS, MINUTE_MS } from '../constants/time'

/**
 * The people of Vila do Sino (docs/design/village.md section 4). Each has a post in front of their door, a home they
 * go into at night, and one walk around the fair square a day. Where those are is in the village map (spawns named by
 * npcSpawn); when they are there is here.
 */
export const VILLAGE_NPC = {
  lurdinha: 'lurdinha',
  patricia: 'patricia',
  cida: 'cida',
  ana: 'ana',
  cedinho: 'cedinho',
  guilherme: 'guilherme',
} as const
export type VillageNpcId = (typeof VILLAGE_NPC)[keyof typeof VILLAGE_NPC]
export const VILLAGE_NPC_IDS: readonly VillageNpcId[] = Object.values(VILLAGE_NPC)

export function isVillageNpcId(value: unknown): value is VillageNpcId {
  return typeof value === 'string' && (VILLAGE_NPC_IDS as readonly string[]).includes(value)
}

/** Village hours (Lucas, 2026-12-07): the NPCs come out at the 5h bell and go home at 19h. */
export const VILLAGE_OPEN_MINUTE = (5 * HOUR_MS) / MINUTE_MS
export const VILLAGE_CLOSE_MINUTE = (19 * HOUR_MS) / MINUTE_MS

export interface VillageNpcInfo {
  /** Shown on the name chip and the speech box. */
  name: string
  look: CharacterLook
  /** Which way they look at their post when nobody is near (toward the street or over their counter). */
  postFacing: Facing
  /** Brasília minute of the day their walk around the fair square starts; staggered so they rarely walk together. */
  strollMinute: number
}

/** Tio Cedinho: the old uncle who hands the farm over. White hair and beard under a straw hat. */
export const UNCLE_LOOK: CharacterLook = {
  body: 'homem',
  tone: 'morena',
  wearing: [
    { item: 'botas' },
    { item: 'calca', variant: 'marrom' },
    { item: 'camisa', variant: 'verde' },
    { item: 'cabelo-curto', variant: 'branco' },
    { item: 'barba', variant: 'grisalho' },
    { item: 'chapeu' },
  ],
}

/** Guilherme, drawn from the pictures Lucas sent: a frayed straw hat, a short beard and a plaid flannel over black. */
const GUILHERME_LOOK: CharacterLook = {
  body: 'homem',
  wearing: [
    { item: 'botas' },
    { item: 'calca', variant: 'jeans' },
    { item: 'camisa-xadrez', variant: 'flanela' },
    { item: 'flanela' },
    { item: 'cabelo-raspado' },
    { item: 'sobrancelhas' },
    { item: 'barba-rala' },
    { item: 'chapeu-desfiado' },
  ],
}

export const VILLAGE_NPCS: Readonly<Record<VillageNpcId, VillageNpcInfo>> = {
  // Patricia stays by the animals through closing time.
  patricia: { name: 'Patricia', look: PATRICIA_LOOK, postFacing: 'down', strollMinute: VILLAGE_CLOSE_MINUTE },
  lurdinha: {
    postFacing: 'down-left',
    name: 'Tia Lurdinha',
    look: {
      body: 'mulher',
      wearing: [
        { item: 'botas' },
        { item: 'calca', variant: 'marrom' },
        { item: 'camisa', variant: 'creme' },
        { item: 'cabelo-coque' },
        { item: 'oculos-grau' },
        { item: 'lenco' },
        { item: 'lenco-coque' },
        { item: 'avental' },
      ],
    },
    strollMinute: 12 * 60 + 30,
  },
  cida: {
    postFacing: 'down',
    name: 'Dona Cida',
    look: {
      body: 'mulher',
      tone: 'escura',
      wearing: [
        { item: 'botas' },
        { item: 'calca', variant: 'caqui' },
        { item: 'camisa' },
        { item: 'cabelo-curto' },
        { item: 'avental', variant: 'couro' },
      ],
    },
    strollMinute: 9 * 60 + 40,
  },
  ana: {
    postFacing: 'down',
    name: 'Ana',
    look: {
      body: 'mulher',
      wearing: [
        { item: 'botas' },
        { item: 'calca', variant: 'caqui' },
        { item: 'camisa', variant: 'creme' },
        { item: 'colete-pesca' },
        { item: 'cabelo-ondas' },
        { item: 'oculos-gatinho' },
      ],
    },
    strollMinute: 14 * 60 + 20,
  },
  cedinho: { name: 'Tio Cedinho', look: UNCLE_LOOK, postFacing: 'down', strollMinute: 16 * 60 + 30 },
  guilherme: { name: 'Guilherme', look: GUILHERME_LOOK, postFacing: 'down', strollMinute: 11 * 60 },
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

/** NPCs walk slower than players (3.2 tiles/s): an easy target to tap. */
export const NPC_WALK_SPEED_TILES_PER_SECOND = 1.6
/** A walking NPC stops and turns to a player this close (docs: "within 2 tiles"); one at its post turns too. */
export const NPC_NOTICE_TILES = 2
/** A player this close may talk to an NPC (the client walks them there first). */
export const NPC_TALK_REACH_TILES = 2.5
/** After a talk the NPC stays turned to the player this long before going on. */
export const NPC_TALK_HOLD_MS = 6000
