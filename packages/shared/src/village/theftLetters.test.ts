import { describe, expect, it } from 'vitest'
import { drawTheftLetter, MANY_UNITS_STOLEN, THEFT_LETTERS, THEFT_SCENE, type TheftLoss } from './theftLetters'

const loss = (about: Partial<TheftLoss> = {}): TheftLoss => ({ name: 'Bia', itemId: 'cenoura', qty: 2, ...about })

/** Every letter these thefts may bring, over an even spread of dice. */
function drawn(losses: readonly TheftLoss[]) {
  const dice = Array.from({ length: 20 }, (_, i) => i / 20)
  return new Set(
    dice.flatMap((first) =>
      dice.map((second) => {
        const rolls = [first, second]
        return drawTheftLetter(losses, () => rolls.shift() ?? second)
      }),
    ),
  )
}

describe("Danilo's letters about thefts", () => {
  it('draws any general letter when the thefts have nothing special', () => {
    expect(drawn([loss()])).toEqual(new Set(THEFT_LETTERS))
  })

  it.each<[string, TheftLoss[]]>([
    ['óculos escuros', [loss({ scenes: [THEFT_SCENE.night] })]],
    ['Chovia', [loss({ scenes: [THEFT_SCENE.rain] })]],
    ['neblina', [loss({ scenes: [THEFT_SCENE.fog] })]],
    ['frio', [loss({ scenes: [THEFT_SCENE.frost] })]],
    ['cachorro', [loss({ scenes: [THEFT_SCENE.dog] })]],
    ['galinhas', [loss({ itemId: 'ovo' })]],
    ['celeiro', [loss({ itemId: 'leite-cabra' })]],
    ['Senta antes', [loss({ qty: MANY_UNITS_STOLEN })]],
    ['Uma pessoa só', [loss(), loss({ itemId: 'milho' })]],
    ['Tinha fila', [loss(), loss({ name: 'Caio' })]],
  ])('adds the letter "%s" only when it is true, and still draws the general ones', (words, losses) => {
    const themed = [...drawn(losses)].filter((letter) => !THEFT_LETTERS.includes(letter))
    expect(themed.map(({ opening }) => opening)).toEqual([expect.stringContaining(words)])
    expect(drawn(losses).size).toBe(THEFT_LETTERS.length + 1)
  })
})
