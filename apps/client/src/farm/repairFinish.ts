import {
  GREENHOUSE_UPGRADE_LINE,
  REPAIR_FINISH_LINES,
  REPAIRS,
  REPAIR_UNLOCK,
  type BuildWhat,
  type RepairUnlock,
} from '@ff2/shared'
import { REPAIR_UNLOCK_WORDS } from '../constants/carpentry'

export type Repair = Exclude<BuildWhat, string>

const TITLE: Record<RepairUnlock, string> = {
  [REPAIR_UNLOCK.dog]: 'Casinha consertada',
  [REPAIR_UNLOCK.riverRoad]: 'Ponte consertada',
  [REPAIR_UNLOCK.estufa3]: 'Estufa consertada',
  [REPAIR_UNLOCK.estufa4]: 'Estufa maior',
  [REPAIR_UNLOCK.estufa5]: 'Estufa maior',
  [REPAIR_UNLOCK.bica2Rows]: 'Bica consertada',
  [REPAIR_UNLOCK.bica4Rows]: 'Bica consertada',
  [REPAIR_UNLOCK.barometer]: 'Estação pronta',
  [REPAIR_UNLOCK.gauge]: 'Estação ampliada',
  [REPAIR_UNLOCK.hygrometer]: 'Estação ampliada',
  [REPAIR_UNLOCK.bicaAll]: 'Bica consertada',
  [REPAIR_UNLOCK.baking]: 'Forno consertado',
  [REPAIR_UNLOCK.nursery]: 'Viveiro consertado',
  [REPAIR_UNLOCK.flour]: 'Monjolo consertado',
  [REPAIR_UNLOCK.kitchen]: 'Cozinha pronta',
  [REPAIR_UNLOCK.soon]: '',
}

export function repairSealText({ repair, level }: Repair) {
  const unlock = REPAIRS[repair][level - 1]?.unlocks
  if (!unlock || unlock === REPAIR_UNLOCK.soon) return
  const detail = unlock === REPAIR_UNLOCK.dog ? 'chegou o cachorro' : REPAIR_UNLOCK_WORDS[unlock]
  return TITLE[unlock] + '\n' + detail
}

/** The same news on one line, for a toast. */
export function repairDoneNote(repair: Repair): string {
  return (repairSealText(repair) ?? '').replace('\n', ': ')
}

export function repairFinishLine({ repair, level }: Repair, random = Math.random) {
  if (repair === 'estufa' && level > 1) return GREENHOUSE_UPGRADE_LINE
  return REPAIR_FINISH_LINES[Math.floor(random() * REPAIR_FINISH_LINES.length)]!
}

export function repairScaffold({ repair, level }: Repair) {
  if (repair === 'estacao') return 'andaime_1x1'
  if (repair === 'estufa') return 'andaime_3x3'
  if (repair === 'bica') return 'andaime_' + (level + 1) + 'x1'
  return 'andaime_2x2'
}
