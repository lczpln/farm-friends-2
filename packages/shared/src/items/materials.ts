/** Item ids of the materials clearing the farm gives (also their atelier icon ids). */
export const MATERIAL_ID = {
  /** Split firewood from trees and stumps (the machado). */
  lenha: 'lenha',
  /** Cut tall grass from the weeds (the foice). */
  capim: 'capim',
  /** Broken stone from the rocks (the picareta). */
  pedra: 'pedra',
} as const
export type MaterialId = (typeof MATERIAL_ID)[keyof typeof MATERIAL_ID]

export interface MaterialSheet {
  id: MaterialId
  name: string
  /** What the shipping box pays per unit: cheap, a farm's spare wood is worth more in repairs (economy-balance.md). */
  sellPrice: number
}

export const MATERIALS: readonly MaterialSheet[] = [
  { id: MATERIAL_ID.lenha, name: 'Lenha', sellPrice: 4 },
  { id: MATERIAL_ID.capim, name: 'Capim', sellPrice: 1 },
  { id: MATERIAL_ID.pedra, name: 'Pedra', sellPrice: 5 },
]
