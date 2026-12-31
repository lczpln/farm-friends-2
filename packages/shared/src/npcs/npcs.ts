import type { CharacterLook, WearChoice } from '../account/characterLook'

/**
 * Everybody in the game who is no player (Lucas 2026-12-31: one base for every NPC). Who they are is here and nowhere
 * else: name, clothes and pace. Their voice is in the client's `NPC_VOICES`, what they say in `npcLines`, and how they
 * walk, stand and look at people in `NpcBody`.
 */
export const NPC = {
  lurdinha: 'lurdinha',
  patricia: 'patricia',
  cida: 'cida',
  ana: 'ana',
  cedinho: 'cedinho',
  guilherme: 'guilherme',
  danilo: 'danilo',
  wilso: 'wilso',
} as const
export type NpcId = (typeof NPC)[keyof typeof NPC]
export const NPC_IDS: readonly NpcId[] = Object.values(NPC)

export const isNpcId = (id: unknown): id is NpcId => (NPC_IDS as readonly unknown[]).includes(id)

export interface NpcInfo {
  /** Shown on their paper tag and the speech box. */
  name: string
  look: CharacterLook
  /** How fast they walk (tiles per second). */
  walkSpeed: number
}

/** Slower than players (3.2 tiles/s): an easy target to tap. */
const VILLAGER_WALK_SPEED = 1.6
/** A little faster than the villagers: somebody with a round to make or a job waiting. */
export const BUSY_WALK_SPEED = 2
/** Wilso only ever walks round his stretcher, at a player's pace. */
const DOCTOR_WALK_SPEED = 3.2

export const NPCS: Readonly<Record<NpcId, NpcInfo>> = {
  patricia: {
    name: 'Patricia',
    walkSpeed: VILLAGER_WALK_SPEED,
    look: {
      body: 'mulher',
      wearing: [
        { item: 'botas' },
        { item: 'camisa', variant: 'xadrez-vermelho' },
        { item: 'manga-xadrez' },
        { item: 'jardineira' },
        { item: 'cabelo-longo', variant: 'castanho-mechas' },
        { item: 'oculos-grau' },
      ],
    },
  },
  lurdinha: {
    name: 'Tia Lurdinha',
    walkSpeed: VILLAGER_WALK_SPEED,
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
  },
  cida: {
    name: 'Dona Cida',
    walkSpeed: VILLAGER_WALK_SPEED,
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
  },
  ana: {
    name: 'Ana',
    walkSpeed: VILLAGER_WALK_SPEED,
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
  },
  // The old uncle who hands the farm over: white hair and beard under a straw hat.
  cedinho: {
    name: 'Tio Cedinho',
    walkSpeed: VILLAGER_WALK_SPEED,
    look: {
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
    },
  },
  // Drawn from the pictures Lucas sent: wavy hair, a goatee and a plaid flannel over black. He looks like anybody.
  guilherme: {
    name: 'Guilherme',
    walkSpeed: VILLAGER_WALK_SPEED,
    look: {
      body: 'homem',
      wearing: [
        { item: 'botas' },
        { item: 'calca' },
        { item: 'camisa-xadrez', variant: 'flanela' },
        { item: 'flanela' },
        { item: 'cabelo-ondulado' },
        { item: 'barbicha' },
      ],
    },
  },
  // Drawn from the real Danilo (Lucas 2026-12-11): a dark cap, round sunglasses, a goatee, a white T-shirt; and for his
  // round a lit lantern in hand and a burlap sack on his back (so he reads at night as someone coming for the box).
  danilo: {
    name: 'Danilo',
    walkSpeed: BUSY_WALK_SPEED,
    look: {
      body: 'homem',
      wearing: [
        { item: 'botas' },
        { item: 'calca' },
        { item: 'camisa', variant: 'branca' },
        { item: 'cabelo-curto' },
        { item: 'cavanhaque' },
        { item: 'oculos' },
        { item: 'bone' },
        { item: 'saco' },
        { item: 'lampiao' },
      ],
    },
  },
  // In his coat, at the clinic and on the tickets of the order board.
  wilso: {
    name: 'Wilso',
    walkSpeed: DOCTOR_WALK_SPEED,
    look: {
      body: 'homem',
      wearing: [
        { item: 'botas', variant: 'preto' },
        { item: 'calca', variant: 'preto' },
        { item: 'camisa', variant: 'branca' },
        { item: 'jaleco-wilso' },
        { item: 'cabelo-wilso' },
      ],
    },
  },
}

/** What an NPC wears as a room's state and a figure take it, with what they hold for a job on top. */
export function npcLookJson(npc: NpcId, ...holding: readonly WearChoice['item'][]): string {
  const { look } = NPCS[npc]
  return JSON.stringify({ ...look, wearing: [...look.wearing, ...holding.map((item) => ({ item }))] })
}
