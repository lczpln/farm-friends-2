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
import { stoveView } from './StoveBook'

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
  const view = stoveView(doc, start, notify)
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
    expect(plank('moqueca')).toMatchObject({ label: 'Cozinhar · tomate perfeito', cost: { itemId: 'lenha', qty: 1 } })
    expect(plank('sashimi').label).toBe('Cozinhar · peixe bom')
    expect(plank('bolo-de-fuba').label).toBe('Cozinhar · leite perfeito')
    expect(plank('pamonha').label).toBe('Cozinhar')
    plank('moqueca').run!(1, { x: 0, y: 0 })
    expect(start).toHaveBeenCalledWith(expect.objectContaining({ product: 'moqueca' }))
  })

  it('opens on a dish that takes nothing with stars', () => {
    const { view, entries } = bookOf(cook(['lenha', 1], ['peixe-lambari', 1, 2], ['milho', 2]))
    expect(entries[view.firstPick!(entries)]!.itemId).toBe('pamonha')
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
})
