import {
  BAR_ITEM_ID,
  HOUSE_ROOM_NAMES,
  MATERIAL_ID,
  REPAIRS,
  REPAIRS_SOON,
  REPAIR_IDS,
  REPAIR_NAME,
  repairStepName,
  type RepairId,
} from '@ff2/shared'
import { jobKey } from '../itemLinks'
import { materialsOf } from './materials'

const icons: Partial<Record<RepairId, string>> = {
  viveiro: 'viveiro',
  monjolo: 'monjolo',
  forno: 'forno',
  casinha: 'reparo-casinha',
  ponte: 'reparo-ponte',
  estufa: 'reparo-estufa',
  bica: 'reparo-bica',
  estacao: 'barometro',
  casa: 'desbloqueio-cozinha',
}

/** A repair with all its levels together. The farmhouse's renovation is known by the room it brings. */
export const repairName = (id: RepairId): string => (id === 'casa' ? HOUSE_ROOM_NAMES[0] : REPAIR_NAME[id])

/** The carpentry only accepts released jobs. The timeline and price table share this list. */
export function repairRows() {
  return REPAIR_IDS.filter((id) => !REPAIRS_SOON.has(id))
    .flatMap((id) =>
      REPAIRS[id].map((step, index) => ({
        ...step,
        id,
        key: jobKey(id, index + 1),
        icon: icons[id] ?? 'tora',
        materials: materialsOf({
          [MATERIAL_ID.lenha]: step.wood,
          [MATERIAL_ID.pedra]: step.stone,
          [BAR_ITEM_ID.copper]: step.copperBars ?? 0,
        }),
        name: repairStepName(id, index + 1),
      })),
    )
    .sort((a, b) => a.nivel - b.nivel)
}
