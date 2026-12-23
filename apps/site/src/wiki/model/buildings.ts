/** Tio Cedinho's buildings and the workbench's machines: price, materials and time, read from their own tables. */
import {
  BARN_BUILDS,
  BAR_ITEM_ID,
  BAR_ITEM_NAMES,
  BUILD_HOURS,
  BUILD_ID,
  COOP_BUILDS,
  HOUR_MS,
  MACHINES,
  MACHINE_IDS,
  MATERIALS,
  WORKBENCH_BUILD,
  type BuildId,
} from '@ff2/shared'

export interface Material {
  icon: string
  name: string
  qty: number
}

const BUILDS = { ...COOP_BUILDS, ...BARN_BUILDS, [BUILD_ID.workbench]: WORKBENCH_BUILD }

const ICON: Readonly<Record<BuildId, string>> = {
  'coop-4': 'desbloqueio-galinheiro',
  'coop-8': 'desbloqueio-galinheiro',
  'coop-12': 'desbloqueio-galinheiro',
  silo: 'desbloqueio-silo',
  bancada: 'desbloqueio-bancada',
  'barn-4': 'desbloqueio-celeiro',
  'barn-8': 'desbloqueio-celeiro',
  'barn-12': 'desbloqueio-celeiro',
}

/** Bars whose picture in the sheet is not named like the item. */
const BAR_ICON: Readonly<Record<string, string>> = {
  [BAR_ITEM_ID.silver]: 'barra-cobre-prata',
  [BAR_ITEM_ID.gold]: 'barra-cobre-ouro',
}

const materialsOf = (materials: Readonly<Record<string, number>>): Material[] =>
  Object.entries(materials).map(([id, qty]) => ({
    icon: BAR_ICON[id] ?? id,
    name: BAR_ITEM_NAMES[id] ?? MATERIALS.find((material) => material.id === id)?.name ?? id,
    qty,
  }))

export const buildRows = () =>
  (Object.keys(BUILDS) as BuildId[])
    .map((id) => ({
      id,
      icon: ICON[id],
      nivel: BUILDS[id].nivel,
      reis: BUILDS[id].reis,
      materials: materialsOf(BUILDS[id].materials),
      workMs: BUILD_HOURS[id] * HOUR_MS,
    }))
    .sort((a, b) => a.nivel - b.nivel)

export const machineRows = () =>
  MACHINE_IDS.map((id) => ({
    id,
    icon: id,
    name: MACHINES[id].name,
    nivel: MACHINES[id].nivel,
    reis: MACHINES[id].reis,
    materials: materialsOf(MACHINES[id].materials),
    craftMs: MACHINES[id].hours * HOUR_MS,
  }))
