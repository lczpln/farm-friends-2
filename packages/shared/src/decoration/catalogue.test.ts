import { describe, expect, it } from 'vitest'
import { dayIncomeAt } from '../progress/dayIncome'
import { DECORATION, type DecorationEffect, type DecorationFamily } from './catalogue'

const share: Record<DecorationFamily, number> = {
  Pequenos: 0.1,
  Médios: 0.4,
  Grandes: 1.5,
  Sazonais: 0.5,
  Raras: 0,
  Feira: 0.5,
}

const regular = DECORATION.filter((piece) => !piece.fairOnly && !piece.season && !piece.isRare)

describe('the decoration catalogue (#205)', () => {
  it('keeps every name, Nível and price, including the order of the eight fair pieces', () => {
    expect(new Set(DECORATION.map((piece) => piece.id)).size).toBe(62)
    expect(DECORATION.map(({ name, nivel, reis }) => [name, nivel, reis])).toEqual([
      ['canteiro de margaridas', 2, 20],
      ['vaso de flor', 3, 40],
      ['cerca de madeira', 4, 20],
      ['portão de cerca', 4, 150],
      ['placa com nome', 5, 100],
      ['banco', 6, 120],
      ['galo cata-vento', 7, 160],
      ['lampião', 8, 250],
      ['pilha de lenha', 14, 1400],
      ['fardo de feno', 17, 2500],
      ['balaio de frutas', 20, 4300],
      ['filtro de barro', 23, 7300],
      ['sino de vento', 31, 14000],
      ['casinha de joão-de-barro', 32, 15000],
      ['varal de roupas', 38, 22000],
      ['bebedouro de passarinho', 39, 23000],
      ['rádio de pilha', 40, 24000],
      ['carrinho de mão', 41, 100000],
      ['rede', 42, 110000],
      ['cadeira de balanço', 43, 110000],
      ['espantalho enfeitado', 44, 120000],
      ['balanço de pneu', 46, 130000],
      ['mesa com toalha xadrez', 47, 140000],
      ['caramanchão', 48, 140000],
      ['carroça enfeitada', 49, 150000],
      ['lagoinha com patos', 50, 160000],
      ['ipê-amarelo', 51, 170000],
      ['fonte', 52, 170000],
      ['oratório', 53, 180000],
      ['moinho de vento', 54, 720000],
      ['gazebo', 55, 760000],
      ['carro de boi', 56, 800000],
      ["roda d'água", 57, 840000],
      ['casa na árvore', 58, 880000],
      ['capela de quintal', 59, 920000],
      ['mirante', 60, 970000],
      ['bandeirinhas', 5, 450],
      ['fogueira', 10, 2500],
      ['presépio', 10, 2500],
      ['guirlanda', 4, 350],
      ['arco de serpentina', 6, 600],
      ['balão de enfeite', 7, 800],
      ['árvore de Natal', 8, 1200],
      ['máscara de Carnaval', 6, 700],
      ['balão de São João', 7, 900],
      ['guirlanda de porteira', 8, 1200],
      ['estandarte de Reis', 9, 1500],
      ['coroa de ipê', 10, 2500],
      ['sino de bambu', 1, 0],
      ['carranca do rio', 1, 0],
      ['lampião de cristal', 1, 0],
      ['ferradura da sorte', 1, 0],
      ['ninho de joão-de-barro', 1, 0],
      ['troféu de pesca', 1, 0],
      ['galo de barro', 4, 350],
      ['fitas do Bonfim', 5, 450],
      ['boneca de pano', 6, 600],
      ['tapete de fuxico', 7, 800],
      ['carranca', 8, 1200],
      ['móbile de garrafas', 9, 1600],
      ['lanterna de papel', 11, 3000],
      ['viola caipira', 12, 4500],
    ])
    expect(regular).toHaveLength(36)
    expect(regular.map((piece) => piece.family)).toEqual([
      ...Array(17).fill('Pequenos'),
      ...Array(12).fill('Médios'),
      ...Array(7).fill('Grandes'),
    ])
    expect(DECORATION.filter((piece) => piece.fairOnly)).toEqual(DECORATION.slice(-8))
    expect(DECORATION.filter((piece) => piece.family === 'Sazonais')).toEqual(
      DECORATION.filter((piece) => piece.season),
    )
  })

  it('fills each empty Nível once and ends with the mirante', () => {
    const levels = [14, 17, 20, 23, 32, 39, 42, 44, ...Array.from({ length: 15 }, (_, i) => 46 + i)]
    for (const nivel of levels) {
      expect(regular.filter((piece) => piece.nivel === nivel)).toHaveLength(1)
    }
    expect(regular.at(-1)).toMatchObject({ id: 'mirante', nivel: 60 })
  })

  it('matches the DAY rule for all 28 redistributed pieces and records the exceptions in the retained prices', () => {
    const redistributed = regular.filter((piece) => piece.nivel > 8)
    expect(redistributed).toHaveLength(28)
    const exceptions = []
    for (const piece of DECORATION) {
      const { nivel, family, reis } = piece
      if (nivel <= 8 && !piece.fairOnly && !piece.season) continue
      const day = nivel <= 36 ? dayIncomeAt(nivel) : 200_000 * 1.05 ** (nivel - 36)
      const calculated = Number((share[family] * day).toPrecision(2))
      if (reis !== calculated) exceptions.push([piece.id, reis, calculated])
    }
    // #205 explicitly keeps seasonal and fair prices, and Lucas approved the gate's (2026-12-29): these differ from the
    // two-significant-figure rule in #280.
    expect(exceptions).toEqual([
      ['bandeirinhas', 450, 490],
      ['fogueira', 2_500, 2_300],
      ['presepio', 2_500, 2_300],
      ['arco-de-serpentina', 600, 640],
      ['porteira-carnaval', 700, 640],
      ['porteira-sao-joao', 900, 800],
      ['porteira-folia', 1_500, 1_700],
      ['porteira-ipe', 2_500, 2_300],
      ['fitas-do-bonfim', 450, 490],
      ['boneca-de-pano', 600, 640],
      ['mobile-de-garrafas', 1_600, 1_700],
      ['lanterna-de-papel', 3_000, 3_200],
      ['viola-caipira', 4_500, 4_400],
    ])
  })

  it('keeps tap sounds and night lights distinct from idle animations', () => {
    const ids = (effect: DecorationEffect) =>
      DECORATION.filter((piece) => piece.effects.includes(effect)).map((piece) => piece.id)
    expect(ids('mexe')).toEqual([
      'canteiro-de-margaridas',
      'galo-cata-vento',
      'casinha-de-joao-de-barro',
      'varal-de-roupas',
      'bebedouro-de-passarinho',
      'rede',
      'balanco-de-pneu',
      'lagoinha-com-patos',
      'ipe-amarelo',
      'carro-de-boi',
      'arvore-de-natal',
      'porteira-carnaval',
      'porteira-sao-joao',
      'porteira-natal',
      'porteira-folia',
      'porteira-ipe',
      'porteira-sino',
      'porteira-ferradura',
      'porteira-ninho',
      'fitas-do-bonfim',
      'mobile-de-garrafas',
    ])
    expect(ids('som')).toEqual([
      'sino-de-vento',
      'radio-de-pilha',
      'lagoinha-com-patos',
      'galo-de-barro',
      'viola-caipira',
    ])
    expect(ids('toque')).toEqual([
      'sino-de-vento',
      'radio-de-pilha',
      'rede',
      'cadeira-de-balanco',
      'balanco-de-pneu',
      'lagoinha-com-patos',
      'casa-na-arvore',
      'mirante',
      'viola-caipira',
    ])
    expect(ids('luz')).toEqual([
      'lampiao',
      'oratorio',
      'arvore-de-natal',
      'porteira-sao-joao',
      'porteira-natal',
      'porteira-carranca',
      'porteira-lampiao',
      'lanterna-de-papel',
    ])
  })
})
