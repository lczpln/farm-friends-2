/**
 * The repairs of the uncle's farm (#271, owner approved 2026-12-15/16/17, #205): eight broken pieces Tio Cedinho fixes
 * for réis, wood, stone and real working hours, each unlocking something. The estufa, the weather station and the bica also have two
 * upgrade levels. Every other repair issue reads this table; nothing else types a price or an hour.
 */

export const REPAIR_ID = {
  casinha: 'casinha',
  ponte: 'ponte',
  monjolo: 'monjolo',
  forno: 'forno',
  estufa: 'estufa',
  engenho: 'engenho',
  viveiro: 'viveiro',
  bica: 'bica',
  estacao: 'estacao',
  /** The farmhouse's renovations (#201), ordered on the carpentry's Casa tab: level n = the n-th one. */
  casa: 'casa',
} as const
export type RepairId = (typeof REPAIR_ID)[keyof typeof REPAIR_ID]
export const REPAIR_IDS: readonly RepairId[] = Object.values(REPAIR_ID)

/** What a repair level unlocks: an id the unlock code of each system switches on. */
export const REPAIR_UNLOCK = {
  flour: 'fuba',
  nursery: 'mudas',
  baking: 'assar',
  dog: 'dog',
  riverRoad: 'rio-da-estrada',
  /** Shown as "Em breve" in the beta (#269). */
  soon: 'em-breve',
  estufa3: 'estufa-3x3',
  estufa4: 'estufa-4x4',
  estufa5: 'estufa-5x5',
  bica2Rows: 'bica-2-fileiras',
  bica4Rows: 'bica-4-fileiras',
  bicaAll: 'bica-tudo',
  barometer: 'barometro',
  gauge: 'pluviometro',
  hygrometer: 'higrometro',
  kitchen: 'cozinha',
} as const
export type RepairUnlock = (typeof REPAIR_UNLOCK)[keyof typeof REPAIR_UNLOCK]

export interface RepairLevel {
  /** The farm Nível that opens it. */
  nivel: number
  reis: number
  wood: number
  stone: number
  /** Tio Cedinho's working hours (05:00 to 19:00 only). */
  hours: number
  unlocks: RepairUnlock
  /** Copper bars it also costs (the weather station, #307). */
  copperBars?: number
}

const level = (
  nivel: number,
  reis: number,
  wood: number,
  stone: number,
  hours: number,
  unlocks: RepairUnlock,
): RepairLevel => ({ nivel, reis, wood, stone, hours, unlocks })

/** Level 1 is the repair; the estufa, station and bica have levels 2 and 3 (upgrades). */
export const REPAIRS: Readonly<Record<RepairId, readonly RepairLevel[]>> = {
  casinha: [level(8, 3_500, 30, 0, 2, REPAIR_UNLOCK.dog)],
  ponte: [level(18, 44_000, 50, 40, 8, REPAIR_UNLOCK.riverRoad)],
  monjolo: [level(13, 18_000, 40, 60, 4, REPAIR_UNLOCK.flour)],
  forno: [level(16, 30_000, 30, 100, 6, REPAIR_UNLOCK.baking)],
  estufa: [
    level(25, 150_000, 60, 50, 12, REPAIR_UNLOCK.estufa3),
    level(28, 170_000, 70, 60, 14, REPAIR_UNLOCK.estufa4),
    level(34, 270_000, 90, 80, 14, REPAIR_UNLOCK.estufa5),
  ],
  engenho: [level(84, 180_000, 120, 80, 12, REPAIR_UNLOCK.soon)],
  viveiro: [level(33, 45_000, 80, 60, 6, REPAIR_UNLOCK.nursery)],
  estacao: [
    level(7, 2_400, 30, 10, 2, REPAIR_UNLOCK.barometer),
    { ...level(15, 13_000, 40, 30, 4, REPAIR_UNLOCK.gauge), copperBars: 3 },
    { ...level(29, 25_500, 30, 40, 6, REPAIR_UNLOCK.hygrometer), copperBars: 6 },
  ],
  bica: [
    level(36, 300_000, 60, 120, 8, REPAIR_UNLOCK.bica2Rows),
    level(40, 365_000, 80, 150, 10, REPAIR_UNLOCK.bica4Rows),
    level(45, 465_000, 100, 180, 12, REPAIR_UNLOCK.bicaAll),
  ],
  // One row per renovation, in order; the second one (a bigger bedroom, #806) is its next row.
  casa: [level(15, 35_000, 60, 40, 6, REPAIR_UNLOCK.kitchen)],
}

/** The repairs that show "Em breve" in the beta (their workshops come later, #269): turning one on is one line. */
export const REPAIRS_SOON: ReadonlySet<RepairId> = new Set([REPAIR_ID.engenho])
