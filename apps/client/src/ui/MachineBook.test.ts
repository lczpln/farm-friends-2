import { addItem, createPlayerDoc, defaultStarterLook, MACHINES, type MachineId } from '@ff2/shared'
import { describe, expect, it, vi } from 'vitest'
import { machineBook } from './MachineBook'

/** The bench of somebody at the Nível of the press, with what the mayonnaise machine takes. */
function bench(...recipes: MachineId[]) {
  const doc = createPlayerDoc({
    id: 'builder',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'fazenda', x: 1, y: 1 },
    now: 0,
  })
  doc.progress.level = MACHINES.prensa.nivel
  doc.recipes = recipes
  doc.inventory = []
  for (const [itemId, qty] of Object.entries(MACHINES.maioneseira.materials)) addItem(doc.inventory, itemId, qty)
  const build = vi.fn()
  const notify = vi.fn()
  const view = machineBook(() => doc, build, notify)
  const cell = (machine: MachineId) => view.entries().find(({ itemId }) => itemId === machine)!
  return { doc, view, cell, plank: (machine: MachineId) => view.actionOf!(cell(machine))!, build, notify }
}

describe("the workbench's recipe book", () => {
  it('opens on a machine that can be built, and the plank builds it', () => {
    const { view, plank, build, cell } = bench('moedor', 'maioneseira', 'prensa')
    const entries = view.entries()
    expect(entries.map(({ itemId }) => itemId)).toEqual(['maioneseira', 'moedor', 'prensa'])
    expect(view.firstPick!(entries)).toBe(0)
    expect(view.recipeOf!(cell('maioneseira'))!.ingredients).toContainEqual({
      itemId: 'lenha',
      name: 'Lenha',
      have: 30,
      need: 30,
    })
    plank('maioneseira').run!(1, { x: 0, y: 0 })
    expect(build).toHaveBeenCalledWith('maioneseira')
  })

  it('says which material is missing', () => {
    const { plank, notify } = bench('prensa')
    expect(plank('prensa')).toMatchObject({ label: 'Falta lenha', disabled: true })
    plank('prensa').onDisabled!()
    expect(notify).toHaveBeenCalledWith('Falta lenha', 'lenha')
  })

  it('shows a recipe not learned yet and who has it, and hides what its Nível still locks', () => {
    const { doc, plank, cell, notify } = bench()
    expect(plank('moedor')).toMatchObject({ label: 'Falta a receita', disabled: true })
    plank('moedor').onDisabled!()
    expect(notify).toHaveBeenCalledWith('A receita tá com a Dona Cida', 'receita')
    expect(cell('moedor').mystery).toBeUndefined()
    doc.progress.level = MACHINES.moedor.nivel
    expect(cell('prensa').mystery).toBe('Nível 30')
  })
})
