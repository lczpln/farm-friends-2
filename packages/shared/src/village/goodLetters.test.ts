import { describe, expect, it } from 'vitest'
import type { LuckNote } from '../player/PlayerDoc'
import { drawAwayLetter, GOOD_LETTERS, MANY_PLANTS_LUCKY, MIXED_LETTERS, type AwayNews } from './goodLetters'
import { THEFT_LETTERS, THEFT_SCENE, type TheftLoss } from './theftLetters'

const help = (about: Partial<LuckNote> = {}): LuckNote => ({ name: 'Ana', qty: 1, ...about })
const loss = (name = 'Bia'): TheftLoss => ({ name, itemId: 'cenoura', qty: 2 })

/** Every letter this news may bring, over an even spread of dice. */
function drawn(news: Partial<AwayNews>) {
  const dice = Array.from({ length: 20 }, (_, i) => i / 20)
  return new Set(
    dice.flatMap((first) =>
      dice.map((second) => {
        const rolls = [first, second]
        return drawAwayLetter({ losses: [], luck: [], ...news }, () => rolls.shift() ?? second)
      }),
    ),
  )
}

describe("Danilo's letters about help", () => {
  it('draws any general letter for one powder, and keeps the thefts their own letters', () => {
    expect(drawn({ luck: [help()] })).toEqual(new Set(GOOD_LETTERS))
    expect(drawn({ losses: [loss()] })).toEqual(new Set(THEFT_LETTERS))
  })

  it.each<[string, LuckNote[]]>([
    ['vaga-lume', [help({ scenes: [THEFT_SCENE.night] })]],
    ['Chovia', [help({ scenes: [THEFT_SCENE.rain] })]],
    ['neblina', [help({ scenes: [THEFT_SCENE.fog] })]],
    ['frio', [help({ scenes: [THEFT_SCENE.frost] })]],
    ['cachorro', [help({ scenes: [THEFT_SCENE.dog] })]],
    ['capricho', [help({ qty: 3 })]],
    ['fila do bem', [help(), help({ name: 'Caio' })]],
  ])('adds the letter "%s" only when it is true, and still draws the general ones', (words, luck) => {
    const themed = [...drawn({ luck })].filter((letter) => !GOOD_LETTERS.includes(letter))
    expect(themed.map(({ opening }) => opening)).toEqual([expect.stringContaining(words)])
    expect(drawn({ luck }).size).toBe(GOOD_LETTERS.length + 1)
  })

  it('says to sit down from many plants on', () => {
    const openings = (qty: number) => [...drawn({ luck: [help({ qty })] })].map(({ opening }) => opening)
    const sit = expect.stringContaining('Senta antes') as string
    expect(openings(MANY_PLANTS_LUCKY - 1)).not.toContainEqual(sit)
    expect(openings(MANY_PLANTS_LUCKY)).toContainEqual(sit)
  })

  it('tells thefts and help in one letter, by whether the same person did both', () => {
    const extra = (losses: TheftLoss[], luck: LuckNote[]) =>
      [...drawn({ losses, luck })].filter((letter) => !MIXED_LETTERS.includes(letter)).map(({ closing }) => closing)
    expect(extra([loss('Bia')], [help()])).toEqual(['Adivinha de quem eu gostei mais.'])
    expect(extra([loss('Ana')], [help()])).toEqual(['Acho que era o troco.'])
    expect(extra([loss('Ana'), loss('Bia')], [help()])).toEqual([])
    expect(drawn({ losses: [loss('Ana'), loss('Bia')], luck: [help()] })).toEqual(new Set(MIXED_LETTERS))
  })
})
