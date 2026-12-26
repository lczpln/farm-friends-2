/** Tio Cedinho's buildings and the workbench's machines: price, materials and time, read from their own tables. */
import { BUILD_HOURS, BUILD_ID, HOUR_MS, MACHINES, MACHINE_IDS, PLACED_BUILDS, type BuildId } from '@ff2/shared'
import { materialsOf } from './materials'

const ICON: Readonly<Record<BuildId, string>> = {
  'coop-4': 'desbloqueio-galinheiro',
  'coop-8': 'desbloqueio-galinheiro',
  'coop-12': 'desbloqueio-galinheiro',
  silo: 'desbloqueio-silo',
  bancada: 'desbloqueio-bancada',
  [BUILD_ID.secondGarden]: 'cerca',
  'barn-4': 'desbloqueio-celeiro',
  'barn-8': 'desbloqueio-celeiro',
  'barn-12': 'desbloqueio-celeiro',
}

export const buildRows = () =>
  (Object.keys(PLACED_BUILDS) as BuildId[])
    .map((id) => ({
      id,
      icon: ICON[id],
      nivel: PLACED_BUILDS[id].nivel,
      reis: PLACED_BUILDS[id].reis,
      materials: materialsOf(PLACED_BUILDS[id].materials),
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
