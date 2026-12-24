/**
 * What the player reads about each biome (pt-BR): the game's biome draw and the site's biome cards use the same words.
 */
import type { Biome } from './biomes'

export interface BiomeText {
  /** Shown as the biome's title. */
  name: string
  /** One line on what the biome gives. */
  advantage: string
  /** One line on what the biome lacks. */
  drawback: string
  /** Tio Cedinho's line when the draw lands on it. */
  uncle: string
}

export const BIOME_TEXT: Record<Biome, BiomeText> = {
  rio: {
    name: 'Beira do rio',
    advantage: 'Peixe no quintal, terra molhada.',
    drawback: 'Pouca madeira e pouca terra seca.',
    uncle: 'Beira do rio! Água não falta, sô.',
  },
  mata: {
    name: 'Mata',
    advantage: 'Madeira de sobra, café na sombra.',
    drawback: 'Muita árvore, pouco espaço aberto.',
    uncle: 'Mata fechada! Machado vai trabalhar.',
  },
  serra: {
    name: 'Serra',
    advantage: 'Pedra de sobra, café da serra.',
    drawback: 'Chão inclinado, água difícil.',
    uncle: 'Serra! Vista bonita e pedra à vontade.',
  },
  campo: {
    name: 'Campo',
    advantage: 'Muita terra plana pro milho.',
    drawback: 'Seco, muito mato e sem peixe.',
    uncle: 'Campo aberto! Dá milho que é uma beleza.',
  },
}
