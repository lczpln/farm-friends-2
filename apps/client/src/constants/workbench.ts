import { NPCS } from '@ff2/shared'

/** The bench's recipe book and its bubble. */
export const WORKBENCH_TEXT = {
  title: 'Bancada',
  verb: 'Construir',
  /** Its recipe is still to be bought at the forge. */
  notLearned: 'Falta a receita',
  whereToLearn: `A receita tá com a ${NPCS.cida.name}`,
  changed: 'Confira os materiais',
} as const

export const WORKBENCH_ICON = 'desbloqueio-bancada'
/** The recipes Dona Cida sells. */
export const MACHINE_RECIPE_ICON = 'receita'

/** The materials fly to the bench one after the other: of a pile, only this many are seen. */
export const WORKBENCH_LOADING = { most: 3, afterMs: 0, everyMs: 80 } as const
