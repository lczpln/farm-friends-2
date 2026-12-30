import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  COOKING_STEPS,
  createPlayerDoc,
  defaultStarterLook,
  MINUTE_MS,
  OVEN,
  STOVE,
  type CookingDish,
  type StoveProduct,
} from '@ff2/shared'
import { describe, expect, it, vi } from 'vitest'
import { QUEUE_LIST } from '../constants/cookingQueue'
import type { AtelierFontData } from './atelierFont'
import { queuePage } from './QueuePage'
import type { SheetStage } from './bag/SheetStage'

const [first, second] = COOKING_STEPS.stove
const cell = { x: 1, y: 2 }

function pageOf(level: number, products: readonly StoveProduct[], now = 0, nivel = second!.level) {
  const doc = createPlayerDoc({
    id: 'cook',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'fazenda', x: 1, y: 1 },
    now: 0,
  })
  doc.progress.level = nivel
  doc.wallet.reis = second!.price
  // Ten minutes each, one after the other.
  const dishes = products.map((product, i): CookingDish<StoveProduct> => ({
    product,
    quality: 0,
    startedAt: i * 10 * MINUTE_MS,
    readyAt: (i + 1) * 10 * MINUTE_MS,
  }))
  doc.cooking.stove = { level, dishes }
  const calls = { take: vi.fn(), grow: vi.fn(), notYet: vi.fn(), short: vi.fn() }
  const view = queuePage('stove', { doc, now: () => now, list: {} as SheetStage, ...calls })
  const entries = view.entries()
  return { doc, view, entries, dishes, ...calls, plank: (i: number) => view.actionOf!(entries[i]!) }
}

describe('the queue of the stove', () => {
  it('has a line for each place and one for the places still to buy', () => {
    const { view, entries, dishes, plank, take, notYet } = pageOf(1, ['moqueca', 'pamonha'], 15 * MINUTE_MS)
    expect(entries.map(({ itemId }) => itemId)).toEqual(['moqueca', 'pamonha', '', 'fila-maior'])
    expect([view.heading, view.closedTitle!(), view.hasReady!()]).toEqual(['2 de 3 lugares', '2/3', true])
    expect(view.firstPick!(entries)).toBe(0)
    expect(view.detailsOf!(entries[0]!, 1)).toEqual([['Pronto'], [{ icon: 'energia' }, '+22']])
    plank(0)!.run!(1, cell)
    expect(take).toHaveBeenCalledWith(dishes[0], cell)
    expect(view.detailsOf!(entries[1]!, 1)).toEqual([['No fogo'], [{ icon: 'relogio' }, '5 min']])
    expect(plank(1)).toMatchObject({ label: 'Retirar', disabled: true })
    plank(1)!.onDisabled!()
    expect(notYet).toHaveBeenCalledWith(dishes[1])
    // An empty place leads to the recipes.
    expect(entries[2]!.opensTab).toBe(0)
  })

  it('says how long a dish that waits still takes, the ones before it included', () => {
    const { view, entries } = pageOf(1, ['moqueca', 'pamonha'], 5 * MINUTE_MS)
    expect(view.hasReady!()).toBe(false)
    expect(view.detailsOf!(entries[1]!, 1)).toEqual([['Na fila'], [{ icon: 'relogio' }, '15 min']])
  })

  it('sells the next places from their Nível on, for réis', () => {
    const early = pageOf(0, [], 0, first!.level - 1)
    expect(early.view.heading).toBe('0 de 1 lugar')
    expect(early.view.firstPick!(early.entries)).toBe(1)
    expect(early.plank(1)).toMatchObject({ label: `Nível ${first!.level}`, locked: true, disabled: true })
    const { doc, view, entries, plank, grow, short } = pageOf(1, [])
    expect(view.detailsOf!(entries[3]!, 1)).toEqual([['Fila com 5 pratos'], [{ icon: 'moeda' }, '130.000']])
    plank(3)!.run!(1, cell)
    expect(grow).toHaveBeenCalledWith(second, cell)
    doc.wallet.reis -= 1
    expect(plank(3)).toMatchObject({ label: 'Falta 1 real', disabled: true })
    plank(3)!.onDisabled!()
    expect(short).toHaveBeenCalled()
  })

  it('has nothing more to sell at its longest, and nothing picked while it is empty', () => {
    const { view, entries } = pageOf(2, [])
    expect(entries).toHaveLength(5)
    expect(view.firstPick!(entries)).toBe(-1)
  })

  it('has room for the name of any dish', () => {
    const fontOf = (name: string) => {
      const file = fileURLToPath(new URL(`../../public/assets/atelier/fontes/${name}.json`, import.meta.url))
      return JSON.parse(readFileSync(file, 'utf8')) as AtelierFontData
    }
    const [label, small] = [fontOf('rotulo'), fontOf('nome')]
    const room = QUEUE_LIST.width - QUEUE_LIST.textX
    const fits = (font: AtelierFontData, name: string) =>
      [...name].reduce((width, letter) => width + (font.chars[letter]?.xadvance ?? Infinity), 0) <= room
    const names = [...OVEN.recipes, ...STOVE.recipes].map(({ name }) => name)
    expect(names.filter((name) => !fits(label, name) && !fits(small, name.toLocaleUpperCase('pt-BR')))).toEqual([])
  })
})
