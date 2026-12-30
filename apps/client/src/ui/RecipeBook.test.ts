import {
  addItem,
  createPlayerDoc,
  defaultStarterLook,
  KITCHEN_TIER,
  REPAIR_ID,
  STOVE,
  type Quality,
  type StoveProduct,
} from '@ff2/shared'
import { describe, expect, it, vi } from 'vitest'
import { recipeBook } from './RecipeBook'

type Held = readonly [itemId: string, qty: number, quality?: Quality]

/** A cook with every recipe open and just these things in the Bolsa. */
function cook(...held: Held[]) {
  const doc = createPlayerDoc({
    id: 'cook',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'fazenda', x: 1, y: 1 },
    now: 0,
  })
  doc.repairs[REPAIR_ID.casa] = KITCHEN_TIER
  doc.progress.level = Math.max(...STOVE.recipes.map(({ level }) => level))
  doc.inventory = []
  for (const [itemId, qty, quality] of held) addItem(doc.inventory, itemId, qty, quality)
  return doc
}

function bookOf(doc: ReturnType<typeof cook>) {
  const start = vi.fn()
  const notify = vi.fn()
  const view = recipeBook('stove', doc, start, () => doc.cooking.stove.dishes.length > 0, notify)
  const entries = view.entries()
  const cell = (dish: StoveProduct) => entries.find(({ itemId }) => itemId === dish)!
  return { view, entries, cell, plank: (dish: StoveProduct) => view.actionOf!(cell(dish))!, start, notify }
}

describe("the stove's recipe book", () => {
  it('counts every common fish together and shows the one that goes in first, the cheapest', () => {
    const { view, cell } = bookOf(cook(['lenha', 1], ['peixe-tilapia', 3], ['peixe-lambari', 1]))
    expect(view.recipeOf!(cell('sashimi'))!.ingredients).toEqual([
      { itemId: 'peixe-lambari', name: 'Peixe comum', have: 4, need: 1 },
    ])
  })

  it('shows the stars the dish would have and names the best thing that leaves the Bolsa', () => {
    const { cell, plank, start } = bookOf(
      cook(
        ['lenha', 1],
        ['peixe-tilapia', 3, 1],
        ['tomate', 1, 3],
        ['abobora', 1, 2],
        ['milho', 2],
        ['fuba', 2],
        ['ovo', 2, 1],
        ['leite-vaca', 1, 3],
      ),
    )
    expect(cell('moqueca').quality).toBe(1)
    expect(plank('moqueca')).toMatchObject({
      label: 'Cozinhar',
      note: 'com tomate perfeito',
      cost: { itemId: 'lenha', qty: 1 },
    })
    expect(plank('sashimi').note).toBe('com peixe comum bom')
    expect(plank('bolo-de-fuba').note).toBe('com leite de vaca perfeito')
    expect(plank('pamonha')).toMatchObject({ label: 'Cozinhar', note: undefined })
    plank('moqueca').run!(1, { x: 0, y: 0 })
    expect(start).toHaveBeenCalledWith(expect.objectContaining({ product: 'moqueca' }), { x: 0, y: 0 })
  })

  it('asks for no lenha where the recipe burns none', () => {
    const { plank } = bookOf(cook(['peixe-lambari', 1]))
    expect(plank('sashimi')).toMatchObject({ label: 'Preparar', cost: undefined })
    expect(plank('sashimi').disabled).toBeFalsy()
  })

  it('opens on a dish that takes nothing with stars', () => {
    const { view, entries } = bookOf(cook(['lenha', 1], ['peixe-lambari', 1, 2], ['milho', 2]))
    expect(entries[view.firstPick!(entries)]!.itemId).toBe('pamonha')
  })

  it('lists what can be made from the newest dish to the oldest, then what lacks something, then the locked ones', () => {
    const doc = cook(['lenha', 1], ['peixe-lambari', 1], ['milho', 2])
    doc.progress.level = 20
    const { view, entries } = bookOf(doc)
    const levelOf = new Map<string, number>(STOVE.recipes.map(({ product, level }) => [product, level]))
    const levels = (kept: (entry: (typeof entries)[number]) => boolean) =>
      entries.filter(kept).map(({ itemId }) => levelOf.get(itemId)!)
    const ready = entries.filter(({ dimmed, locked }) => !dimmed && !locked)
    expect(entries.slice(0, ready.length)).toEqual(ready)
    expect(ready.map(({ itemId }) => itemId)).toEqual(['pamonha', 'sashimi'])
    const lacking = levels(({ dimmed }) => !!dimmed)
    expect(lacking).toEqual([...lacking].sort((a, b) => b - a))
    const locked = levels(({ locked }) => !!locked)
    expect(locked).toEqual([...locked].sort((a, b) => a - b))
    expect(entries.at(-1)!.locked).toBeTruthy()
    // nothing moves while the book is open, whatever leaves the Bolsa
    doc.inventory = []
    expect(view.entries().map(({ itemId }) => itemId)).toEqual(entries.map(({ itemId }) => itemId))
  })

  it('says what is missing, the lenha first, and cooks nothing', () => {
    const cold = bookOf(cook(['milho', 2]))
    expect(cold.plank('pamonha')).toMatchObject({ label: 'Falta lenha', disabled: true })
    const { plank, start, notify } = bookOf(cook(['lenha', 1], ['fuba', 1], ['peixe-lambari', 1]))
    expect(plank('peixe-frito')).toMatchObject({ label: 'Falta peixe comum', disabled: true })
    expect(plank('cuscuz-com-ovo')).toMatchObject({ label: 'Falta ovo', disabled: true })
    plank('peixe-frito').onDisabled!()
    expect(notify).toHaveBeenCalledWith('Falta peixe comum', 'peixe-lambari')
    expect(start).not.toHaveBeenCalled()
  })

  it('puts one more in the queue while a dish cooks, until its places are taken', () => {
    const doc = cook(['lenha', 9], ['milho', 9])
    doc.cooking.stove = {
      level: 1,
      dishes: [
        { product: 'pamonha', quality: 0, startedAt: 0, readyAt: 1 },
        { product: 'pamonha', quality: 0, startedAt: 1, readyAt: 2 },
      ],
    }
    const { plank, notify } = bookOf(doc)
    expect(plank('pamonha')).toMatchObject({ label: 'Pôr na fila', cost: { itemId: 'lenha', qty: 1 } })
    doc.cooking.stove.dishes.push({ product: 'pamonha', quality: 0, startedAt: 2, readyAt: 3 })
    expect(plank('pamonha')).toMatchObject({ label: 'Fila cheia', disabled: true })
    expect(plank('pamonha').locked).toBeFalsy()
    plank('pamonha').onDisabled!()
    expect(notify).toHaveBeenCalledWith('Fila cheia', expect.any(String))
  })
})
