/** Cells the price tables share: a picture with its name, and the materials a job asks for. */
import { el, icon } from '../dom'
import { number } from '../format'
import { BUILDINGS } from '../guideTexts'
import type { Material } from '../model/materials'

export const named = (iconId: string, name: string): HTMLElement => el('span', { class: 'wk-nome' }, icon(iconId), name)

export const materialList = (materials: readonly Material[]): HTMLElement =>
  el(
    'span',
    { class: 'wk-materiais' },
    ...materials.map((material) =>
      named(material.icon, BUILDINGS.material(material.qty, number(material.qty), material.name)),
    ),
  )
