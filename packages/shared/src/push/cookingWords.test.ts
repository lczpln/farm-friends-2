import { expect, it } from 'vitest'
import { cookingWords, type AwayDishes, type CookingNews } from './cookingWords'

const broa: AwayDishes = { id: 'oven 1', products: ['broa-de-milho'], spot: 'oven', readyAt: 0 }
const moqueca: AwayDishes = { id: 'stove 1', products: ['moqueca'], spot: 'stove', readyAt: 0 }
const said = (news: Partial<CookingNews>) => {
  const { title, body } = cookingWords({ ready: [], soon: [], waiting: [], ...news })
  return [title, body]
}

it('names the dish and where it is', () => {
  expect(said({ ready: [broa] })).toEqual(['Broa de milho no ponto!', 'Já pode tirar do forno.'])
  expect(said({ ready: [moqueca] })).toEqual(['Moqueca no ponto!', 'Já pode tirar do fogão.'])
})

it('tells the oven and the stove in one notification', () => {
  expect(said({ ready: [broa, moqueca] })).toEqual([
    'Comida no ponto!',
    'Já pode tirar broa de milho do forno e moqueca do fogão.',
  ])
  expect(said({ ready: [moqueca], soon: [broa] })[1]).toBe(
    'Já pode tirar do fogão. Daqui a pouco tem broa de milho no forno também.',
  )
  expect(said({ ready: [moqueca], waiting: [broa] })[1]).toBe(
    'Já pode tirar do fogão. Ainda tem broa de milho no forno.',
  )
})

it('counts the dishes of a queue instead of naming them all', () => {
  const queue: AwayDishes = { ...moqueca, products: ['moqueca', 'pamonha', 'sashimi'] }
  expect(said({ ready: [queue] })).toEqual(['Comida no ponto!', 'Já pode tirar 3 pratos do fogão.'])
  expect(said({ ready: [queue, broa] })[1]).toBe('Já pode tirar 3 pratos do fogão e broa de milho do forno.')
})
