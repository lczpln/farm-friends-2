/** Cells the price tables share: a picture with its name, and the materials a job asks for. */
import { el, icon } from '../dom'
import { number } from '../format'
import { BUILDINGS } from '../guideTexts'
import { ITEM_ATTR } from '../itemLinks'
import type { Material } from '../model/materials'

/** `key`: the thing it names, which it links to when the wiki tells about it elsewhere (itemLinks.ts). */
export const named = (iconId: string, name: string, key = iconId): HTMLElement =>
  el('span', { class: 'wk-nome', [ITEM_ATTR]: key }, icon(iconId), name)

/** The same on a small paper of its own, for things that stand in a row. */
export const chip = (iconId: string, name: string, key = iconId, search: Record<string, string> = {}): HTMLElement =>
  el('span', { class: 'wk-chip', [ITEM_ATTR]: key, ...search }, icon(iconId), name)

/** Buttons that lead to the parts of a long subject, or to where a kind of thing is told. */
export const jumps = (...chips: readonly HTMLElement[]): HTMLElement => el('div', { class: 'wk-atalhos' }, ...chips)

/** Names in a row, each leading to its thing: "Traíra, Dourado". */
export const namedInline = (things: readonly { key: string; name: string }[]): HTMLElement =>
  el(
    'span',
    {},
    ...things.flatMap(({ key, name }, place) => [place > 0 && ', ', el('span', { [ITEM_ATTR]: key }, name)]),
  )

export const materialList = (materials: readonly Material[]): HTMLElement =>
  el(
    'span',
    { class: 'wk-materiais' },
    ...materials.map((material) =>
      named(material.icon, BUILDINGS.material(material.qty, number(material.qty), material.name), material.key),
    ),
  )
