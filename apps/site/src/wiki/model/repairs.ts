import { REPAIRS, REPAIRS_SOON, REPAIR_IDS, type RepairId } from '@ff2/shared'
import { CARPENTRY } from '../texts'

const icons: Partial<Record<RepairId, string>> = {
  casinha: 'casa',
  ponte: 'desbloqueio-ponte',
  estufa: 'desbloqueio-estufa',
  bica: 'desbloqueio-bica',
  estacao: 'barometro',
}

/** The carpentry only accepts released jobs. The timeline and price table share this list. */
export function repairRows() {
  return REPAIR_IDS.filter((id) => !REPAIRS_SOON.has(id))
    .flatMap((id) =>
      REPAIRS[id].map((step, index) => ({
        ...step,
        id,
        icon: icons[id] ?? 'tora',
        name: CARPENTRY.order(CARPENTRY.names[id], index + 1),
      })),
    )
    .sort((a, b) => a.nivel - b.nivel)
}
