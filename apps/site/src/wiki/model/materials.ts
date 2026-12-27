/** What a job asks for, with the picture and the name of each material. */
import { BAR_ITEM_ID, BAR_ITEM_NAMES, MATERIALS } from '@ff2/shared'

export interface Material {
  icon: string
  /** The thing it links to, when its picture stands for something else. */
  key?: string
  name: string
  qty: number
}

/** Bars whose picture in the sheet is not named like the item. */
const BAR_ICON: Readonly<Record<string, string>> = {
  [BAR_ITEM_ID.silver]: 'barra-cobre-prata',
  [BAR_ITEM_ID.gold]: 'barra-cobre-ouro',
}

/** The sheet's icon of a material: its own id, except for the bars above. */
export const materialIcon = (itemId: string): string => BAR_ICON[itemId] ?? itemId

/** Only what is really asked: a job that takes no stone does not say "0 pedra". */
export const materialsOf = (materials: Readonly<Record<string, number>>): Material[] =>
  Object.entries(materials)
    .filter(([, qty]) => qty > 0)
    .map(([id, qty]) => ({
      icon: materialIcon(id),
      name: BAR_ITEM_NAMES[id] ?? MATERIALS.find((material) => material.id === id)?.name ?? id,
      qty,
    }))
