/** One local material per biome. Each id also names its inventory icon. */
export const FORAGE = { campo: 'pequi', serra: 'pinhao', mata: 'cogumelo', rio: 'argila' } as const
export const FORAGE_IDS: ReadonlySet<string> = new Set(Object.values(FORAGE))

/** Map frames sort after the existing Tiled pieces so their tile numbers stay stable. */
export const forageFrame = (itemId: string) => 'zona-sitio-' + itemId
export const FORAGE_FRAMES: ReadonlySet<string> = new Set([...FORAGE_IDS].map(forageFrame))

export const MATERIAL_ID = {
  pequi: FORAGE.campo,
  pinhao: FORAGE.serra,
  cogumelo: FORAGE.mata,
  argila: FORAGE.rio,
  taboa: 'taboa',
  aguape: 'aguape',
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
  { id: FORAGE.campo, name: 'Pequi', sellPrice: 5 },
  { id: FORAGE.serra, name: 'Pinhão', sellPrice: 5 },
  { id: FORAGE.mata, name: 'Cogumelo', sellPrice: 5 },
  { id: FORAGE.rio, name: 'Argila', sellPrice: 5 },
  { id: MATERIAL_ID.taboa, name: 'Tabôa', sellPrice: 5 },
  { id: MATERIAL_ID.aguape, name: 'Flor de aguapé', sellPrice: 10 },
]
