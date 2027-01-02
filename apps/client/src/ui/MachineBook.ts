import {
  countOf,
  formatDuration,
  HOUR_MS,
  itemName,
  MACHINE_IDS,
  MACHINES,
  type MachineId,
  type PlayerDoc,
} from '@ff2/shared'
import { COOKING_TEXT } from '../constants/cooking'
import { MACHINE_RECIPE_ICON, WORKBENCH_ICON, WORKBENCH_TEXT } from '../constants/workbench'
import type { BagAction, BagView } from './BagPanel'
import { bookView, refusedPlank, type BookRow } from './bookView'
import { DURATION_ICON } from './duration'

type Notify = (text: string, icon: string) => void

function rowOf(machine: MachineId, doc: PlayerDoc, build: (machine: MachineId) => void, notify: Notify): BookRow {
  const { nivel, hours, materials } = MACHINES[machine]
  const ingredients = Object.entries(materials).map(([itemId, need]) => ({
    itemId,
    name: itemName(itemId),
    have: countOf(doc.inventory, itemId),
    need,
  }))
  const isLearned = doc.recipes.includes(machine)
  const lacking = ingredients.find(({ have, need }) => have < need)
  const plank = (): BagAction => {
    if (!isLearned)
      return refusedPlank(WORKBENCH_TEXT.notLearned, () => notify(WORKBENCH_TEXT.whereToLearn, MACHINE_RECIPE_ICON))
    if (!lacking) return { label: WORKBENCH_TEXT.verb, run: () => build(machine) }
    const words = COOKING_TEXT.missing(lacking.name)
    return refusedPlank(words, () => notify(words, lacking.itemId))
  }
  return {
    itemId: machine,
    level: nivel,
    locked: doc.progress.level < nivel,
    available: isLearned && !lacking,
    quality: 0,
    summary: [{ icon: DURATION_ICON }, formatDuration(hours * HOUR_MS)],
    ingredients,
    action: plank,
  }
}

/** The machines the workbench makes, in the same book as the dishes of the oven and the stove (Lucas 2027-01-02). */
export function machineBook(doc: () => PlayerDoc, build: (machine: MachineId) => void, notify: Notify): BagView {
  return bookView({
    icon: WORKBENCH_ICON,
    title: WORKBENCH_TEXT.title,
    heading: COOKING_TEXT.book,
    emptyTitle: COOKING_TEXT.emptyBook,
    lockedLabel: () => WORKBENCH_TEXT.verb,
    rows: () => MACHINE_IDS.map((machine) => rowOf(machine, doc(), build, notify)),
    notify,
  })
}
