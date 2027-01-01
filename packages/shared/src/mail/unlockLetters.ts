import { MACHINES, WORKBENCH_BUILD } from '../constants/machines'
import { BARN_BUILDS, COW_NIVEL, GOAT_NIVEL } from '../constants/barn'
import { COOP_BUILDS } from '../constants/coop'
import { BUILD_ID } from '../constants/builds'
import { HORSE_ID, HORSE_WHISTLE, HORSES, type HorseId } from '../constants/horses'
import { REPAIRS, REPAIRS_SOON, type RepairId } from '../constants/repairs'
import { MINE_OPEN_LEVEL } from '../mine/constants'
import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'
import { VILLAGE_NPC, type VillageNpcId } from '../village/villageNpcs'
import { queueLetter, TOOL_LETTERS, UNLOCK, type UnlockId } from './letters'

interface UnlockLetter {
  level: number
  from: VillageNpcId
  unlock: UnlockId
}

/** A distinct seal id per step lets Danilo group several improvements on the same midnight round. */
function repairs(id: RepairId, ...steps: UnlockId[]): UnlockLetter[] {
  if (REPAIRS_SOON.has(id)) return []
  return REPAIRS[id].map(({ nivel }, index) => {
    const unlock = steps[index]
    if (!unlock) throw new Error(`Missing letter for ${id} step ${index + 1}`)
    return { level: nivel, from: VILLAGE_NPC.cedinho, unlock }
  })
}

const HORSE_LETTERS: Readonly<Record<HorseId, UnlockId>> = {
  [HORSE_ID.pony]: UNLOCK.ponei,
  [HORSE_ID.colt]: UNLOCK.potro,
  [HORSE_ID.mangalarga]: UNLOCK.mangalarga,
  [HORSE_ID.quarterHorse]: UNLOCK.quartoDeMilha,
}

/** Only orders actually available in the village. The workbench shares the coop’s first letter. */
export const UNLOCK_LETTERS: readonly UnlockLetter[] = [
  { level: MINE_OPEN_LEVEL, from: VILLAGE_NPC.cida, unlock: UNLOCK.mina },
  ...TOOL_LETTERS.map(({ level, unlock }) => ({ level, from: VILLAGE_NPC.cida, unlock })),
  { level: MACHINES.moedor.nivel, from: VILLAGE_NPC.cida, unlock: UNLOCK.receitaMoedor },
  { level: MACHINES.maioneseira.nivel, from: VILLAGE_NPC.cida, unlock: UNLOCK.receitaMaioneseira },
  { level: MACHINES.prensa.nivel, from: VILLAGE_NPC.cida, unlock: UNLOCK.receitaPrensa },
  { level: COW_NIVEL, from: VILLAGE_NPC.patricia, unlock: UNLOCK.vacas },
  { level: GOAT_NIVEL, from: VILLAGE_NPC.patricia, unlock: UNLOCK.cabras },
  { level: COOP_BUILDS[BUILD_ID.coop4].nivel, from: VILLAGE_NPC.cedinho, unlock: UNLOCK.galinheiro },
  { level: WORKBENCH_BUILD.nivel, from: VILLAGE_NPC.cedinho, unlock: UNLOCK.bancada },
  { level: COOP_BUILDS[BUILD_ID.coop8].nivel, from: VILLAGE_NPC.cedinho, unlock: UNLOCK.galinheiro8 },
  { level: COOP_BUILDS[BUILD_ID.silo].nivel, from: VILLAGE_NPC.cedinho, unlock: UNLOCK.silo },
  { level: COOP_BUILDS[BUILD_ID.coop12].nivel, from: VILLAGE_NPC.cedinho, unlock: UNLOCK.galinheiro12 },
  { level: BARN_BUILDS[BUILD_ID.barn4].nivel, from: VILLAGE_NPC.cedinho, unlock: UNLOCK.celeiro },
  { level: BARN_BUILDS[BUILD_ID.barn8].nivel, from: VILLAGE_NPC.cedinho, unlock: UNLOCK.celeiro8 },
  { level: BARN_BUILDS[BUILD_ID.barn12].nivel, from: VILLAGE_NPC.cedinho, unlock: UNLOCK.celeiro12 },
  ...repairs('estacao', UNLOCK.estacao, UNLOCK.pluviometro, UNLOCK.higrometro),
  ...repairs('casinha', UNLOCK.casinha),
  ...repairs('monjolo', UNLOCK.monjolo),
  ...repairs('viveiro', UNLOCK.viveiro),
  ...repairs('forno', UNLOCK.forno),
  ...repairs('ponte', UNLOCK.ponte),
  ...repairs('estufa', UNLOCK.estufa, UNLOCK.estufa4, UNLOCK.estufa5),
  ...repairs('bica', UNLOCK.bica, UNLOCK.bica4, UNLOCK.bicaAll),
  ...repairs('casa', UNLOCK.cozinha),
  ...HORSES.map(({ id, nivel }) => ({ level: nivel, from: VILLAGE_NPC.guilherme, unlock: HORSE_LETTERS[id] })),
  { level: HORSE_WHISTLE.nivel, from: VILLAGE_NPC.guilherme, unlock: UNLOCK.apito },
].sort((a, b) => a.level - b.level)

/** Only newly crossed levels. The mine keeps its special retroactive farm tick in queueMineLetter (#184). */
export function queueUnlockLetters(doc: PlayerDoc, before: number, now: EpochMs): void {
  for (const { level, unlock, from } of UNLOCK_LETTERS) {
    if (level > before && level <= doc.progress.level && unlock !== UNLOCK.mina) queueLetter(doc, from, unlock, now)
  }
}
