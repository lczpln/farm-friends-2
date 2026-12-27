import { describe, expect, it } from 'vitest'
import { BUILD_ID } from '../constants/builds'
import { REPAIR_ID, REPAIR_IDS, REPAIRS } from '../constants/repairs'
import type { Build, BuildWhat } from '../player/PlayerDoc'
import { buildHelpWords, buildReadyWords } from './buildWords'

/** Epoch ms for a Brasília time on 2026-12-12 (UTC-3); hours past 24 run into the next days. */
const brazilAt = (hour: number, minute = 0) => Date.UTC(2026, 11, 12, hour + 3, minute)
const job = (what: BuildWhat, readyAt: number, ...helperNames: string[]): Build => ({
  id: 1,
  what,
  place: null,
  startedAt: brazilAt(9),
  readyAt,
  helpers: helperNames,
  helperNames,
})
const ready = (what: BuildWhat, ...names: string[]) => {
  const { title, body } = buildReadyWords(job(what, brazilAt(15), ...names))
  return [title, body]
}

describe('a friend helped', () => {
  const said = (readyAt: number, ...names: string[]) => {
    const words = buildHelpWords(job(BUILD_ID.coop4, readyAt, ...names), brazilAt(11, 20))
    return words && [words.title, words.body]
  }

  it('names who helped and when the job is ready now', () => {
    const today = 'A obra do galinheiro adiantou e fica pronta às 15:50.'
    expect(said(brazilAt(15, 50), 'Bia')).toEqual(['Bia deu uma mãozinha!', today])
    expect(said(brazilAt(15, 50), 'Bia', 'Téo')).toEqual(['Bia e Téo deram uma mãozinha!', today])
    expect(said(brazilAt(15, 50), 'Bia', 'Téo', 'Caio')).toEqual(['Bia e mais 2 deram uma mãozinha!', today])
  })

  it('says the day of a job that is not ready today', () => {
    expect(said(brazilAt(24 + 9, 5), 'Bia')![1]).toMatch(/fica pronta amanhã às 9:05\.$/)
    expect(said(brazilAt(48 + 9, 20), 'Bia')![1]).toMatch(/fica pronta em 2 dias, às 9:20\.$/)
  })

  it('leaves a job done in a moment to its own news', () => {
    expect(said(brazilAt(11, 21), 'Bia')).toBeNull()
  })
})

describe('a job is ready', () => {
  it('says what it opens and who helped', () => {
    const coop = 'Cabem 4 galinhas. A Patricia vende na vila.'
    expect(ready(BUILD_ID.coop4)).toEqual(['O galinheiro ficou pronto!', coop])
    expect(ready(BUILD_ID.coop4, 'Bia')[1]).toBe(`${coop} Bia ajudou!`)
    expect(ready(BUILD_ID.coop4, 'Bia', 'Téo')[1]).toBe(`${coop} Bia e Téo ajudaram!`)
  })

  it.each<[BuildWhat, string, string]>([
    [BUILD_ID.coop12, 'O galinheiro cresceu!', 'Agora cabem 12 galinhas.'],
    [BUILD_ID.barn8, 'O celeiro cresceu!', 'Agora cabem 8 animais.'],
    [BUILD_ID.secondGarden, 'A segunda horta ficou pronta!', 'Tem canteiro novo esperando semente.'],
    [
      { repair: REPAIR_ID.estufa, level: 1 },
      'A estufa ficou pronta!',
      'São 9 canteiros protegidos do frio e do calor.',
    ],
    [{ repair: REPAIR_ID.estufa, level: 2 }, 'A estufa cresceu!', 'Agora são 16 canteiros.'],
    [{ repair: REPAIR_ID.estacao, level: 2 }, 'A estação do tempo melhorou!', 'Agora você vê quanto choveu.'],
    [
      { repair: REPAIR_ID.bica, level: 1, garden: 'second' },
      'A bica da segunda horta ficou pronta!',
      'Toda manhã ela rega 2 fileiras da horta.',
    ],
  ])('%j', (what, title, body) => {
    expect(ready(what)).toEqual([title, body])
  })

  it('has words for every level of every repair', () => {
    for (const repair of REPAIR_IDS)
      REPAIRS[repair].forEach((_, i) => expect(ready({ repair, level: i + 1 })[1], `${repair} ${i + 1}`).toMatch(/\.$/))
  })
})
