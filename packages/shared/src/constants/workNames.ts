import { BARN_SIZES } from './barn'
import { BUILD_ID, type BuildId } from './builds'
import { COOP_SIZES } from './coop'
import { REPAIR_ID, REPAIR_UNLOCK, REPAIRS, type RepairId, type RepairUnlock } from './repairs'

/**
 * What the player reads for each of Tio Cedinho's works, in pt-BR. One table for the game and the wiki, so the same work
 * never has two names (Lucas 2026-12-29).
 */

/** Each repair: its carpentry row, its piece's bubble and paper on the farm (#272). */
export const REPAIR_NAME: Readonly<Record<RepairId, string>> = {
  casinha: 'Casinha do cachorro',
  ponte: 'Ponte',
  monjolo: 'Monjolo',
  forno: 'Forno',
  estufa: 'Estufa',
  engenho: 'Engenho',
  viveiro: 'Viveiro',
  bica: 'Bica',
  estacao: 'Estação do tempo',
  casa: 'Casa',
}

/** The room each renovation of the farmhouse brings (#201), first to last. */
export const HOUSE_ROOM_NAMES = ['Cozinha'] as const

/** What a level opens, in a few words (the same words as the unlock seal, #274). */
export const REPAIR_UNLOCK_WORDS: Readonly<Record<RepairUnlock, string>> = {
  [REPAIR_UNLOCK.dog]: 'chega o cachorro',
  [REPAIR_UNLOCK.riverRoad]: 'o Rio da estrada',
  [REPAIR_UNLOCK.baking]: 'assa broa e doce de abóbora',
  [REPAIR_UNLOCK.nursery]: 'cultiva mudas frutíferas',
  [REPAIR_UNLOCK.flour]: 'transforma milho em fubá',
  [REPAIR_UNLOCK.soon]: 'em breve',
  [REPAIR_UNLOCK.estufa3]: '9 canteiros',
  [REPAIR_UNLOCK.estufa4]: '16 canteiros',
  [REPAIR_UNLOCK.estufa5]: '25 canteiros',
  [REPAIR_UNLOCK.bica2Rows]: 'rega 2 fileiras',
  [REPAIR_UNLOCK.bica4Rows]: 'rega 4 fileiras',
  [REPAIR_UNLOCK.barometer]: 'barômetro',
  [REPAIR_UNLOCK.gauge]: 'pluviômetro',
  [REPAIR_UNLOCK.hygrometer]: 'higrômetro',
  [REPAIR_UNLOCK.bicaAll]: 'rega a horta toda',
  [REPAIR_UNLOCK.kitchen]: 'fogão e receitas',
}

/** A work and what it brings, side by side: "Estufa · 16 canteiros". */
export const workWithWords = (name: string, words: string): string => `${name} · ${words}`

const coop = (hens: number): string => workWithWords('Galinheiro', `${hens} galinhas`)
const barn = (animals: number): string => workWithWords('Celeiro', `${animals} animais`)

/** Each building Tio Cedinho puts up: a bigger one is told by how many it holds. */
export const BUILD_NAME: Readonly<Record<BuildId, string>> = {
  [BUILD_ID.secondGarden]: 'Segunda horta',
  [BUILD_ID.workbench]: 'Bancada',
  [BUILD_ID.silo]: 'Silo',
  [BUILD_ID.coop4]: coop(COOP_SIZES[0]),
  [BUILD_ID.coop8]: coop(COOP_SIZES[1]),
  [BUILD_ID.coop12]: coop(COOP_SIZES[2]),
  [BUILD_ID.barn4]: barn(BARN_SIZES[0]),
  [BUILD_ID.barn8]: barn(BARN_SIZES[1]),
  [BUILD_ID.barn12]: barn(BARN_SIZES[2]),
}

/** The name of one level of a repair: a renovation is its room, and only a repair with several levels says what each brings. */
export function repairStepName(repair: RepairId, level: number): string {
  if (repair === REPAIR_ID.casa) return HOUSE_ROOM_NAMES[level - 1] ?? REPAIR_NAME.casa
  const steps = REPAIRS[repair]
  const step = steps[level - 1]
  const name = REPAIR_NAME[repair]
  return step && steps.length > 1 ? workWithWords(name, REPAIR_UNLOCK_WORDS[step.unlocks]) : name
}
