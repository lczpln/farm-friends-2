import type { CharacterLook } from './character'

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
