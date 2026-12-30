import { expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { harvestWords, readyMachines, type HarvestNews } from './harvestWords'

const said = (news: Partial<HarvestNews>, machines?: string[]) => {
  const { title, body } = harvestWords({ ready: [], soon: [], waiting: [], ...news }, machines)
  return [title, body]
}

it('names what is ready, in a title that keeps to one line', () => {
  expect(said({ ready: ['milho', 'milho'] })).toEqual(['Hora de colher milho!', 'Colha antes que alguém pegue!'])
  expect(said({ ready: ['milho', 'abobora'] })[0]).toBe('Hora de colher milho e abóbora!')
  expect(said({ ready: ['milho', 'abobora', 'tomate', 'couve'] })[0]).toBe('Hora de colher milho, abóbora e mais 2!')
})

it.each([
  [['ovo', 'ovo'], 'Hora de pegar os ovos!'],
  [['leite-vaca', 'leite-cabra'], 'Hora de tirar o leite!'],
  [['ovo', 'leite-vaca'], 'Hora de pegar os ovos e o leite!'],
])('says %j as one does', (ready, title) => {
  expect(said({ ready })).toEqual([title, 'Pegue antes que alguém leve!'])
})

it('adds what comes soon, what still waits and the machines, each thing once', () => {
  const news = { ready: ['milho', 'ovo'], soon: ['milho', 'abobora'], waiting: ['ovo', 'abobora', 'tomate'] }
  expect(said(news, ['no monjolo', 'na prensa'])).toEqual([
    'Hora de colher milho!',
    'Os ovos também estão prontos. Daqui a pouco tem abóbora também. Ainda tem tomate esperando. ' +
      'Colha antes que alguém pegue! Tem coisa pronta no monjolo e na prensa.',
  ])
})

it('finds the machines that are done, not those at work nor the oven, which rings by itself', () => {
  const doc = createPlayerDoc({
    id: 'p1',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'mata', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 10, y: 10 },
    now: 0,
  })
  doc.mill = { quality: 0, startedAt: 0, readyAt: 100 }
  doc.nursery = { sapling: 'muda-laranja', startedAt: 0, readyAt: 200 }
  doc.cooking.oven.dishes = [{ product: 'broa-de-milho', quality: 0, startedAt: 0, readyAt: 100 }]
  expect(readyMachines(doc, 99)).toEqual([])
  expect(readyMachines(doc, 100)).toEqual(['no monjolo'])
})
