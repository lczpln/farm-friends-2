import { BAR_ITEM_ID } from '../items/bars'
import { MATERIAL_ID } from '../items/materials'

export const WORKBENCH_HOURS = 4
export const WORKBENCH_BUILD = {
  nivel: 22,
  reis: 0,
  from: null,
  materials: { [MATERIAL_ID.lenha]: 60, [MATERIAL_ID.pedra]: 40 },
} as const
export const WORKBENCH_FRAME = 'bancada_idle'

/** Each key is also the bag item, icon and idle world frame. Craft hours run through the night. */
export const MACHINES = {
  moedor: {
    name: 'Moedor',
    nivel: 22,
    reis: 8000,
    hours: 2,
    materials: { [MATERIAL_ID.lenha]: 20, [MATERIAL_ID.pedra]: 10, [BAR_ITEM_ID.copper]: 2 },
  },
  /** Lucas 2027-01-01 (#955): with the coop of 8 hens. */
  maioneseira: {
    name: 'Maioneseira',
    nivel: 26,
    reis: 20000,
    hours: 4,
    materials: { [MATERIAL_ID.lenha]: 30, [MATERIAL_ID.pedra]: 15, [BAR_ITEM_ID.copper]: 3 },
  },
  prensa: {
    name: 'Prensa',
    nivel: 30,
    reis: 30000,
    hours: 6,
    materials: { [MATERIAL_ID.lenha]: 40, [MATERIAL_ID.pedra]: 20, [BAR_ITEM_ID.silver]: 4 },
  },
} as const
export type MachineId = keyof typeof MACHINES
export const MACHINE_IDS = Object.keys(MACHINES) as MachineId[]
export const isMachineId = (id: unknown): id is MachineId => typeof id === 'string' && Object.hasOwn(MACHINES, id)
