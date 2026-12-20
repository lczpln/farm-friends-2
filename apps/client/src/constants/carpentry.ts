import { BUILD_ID, type CoopBuildId, REPAIR_UNLOCK, atDensity, type RepairId, type RepairUnlock } from '@ff2/shared'

export const SCAFFOLD: Record<CoopBuildId, string> = {
  [BUILD_ID.coop4]: 'andaime_3x3',
  [BUILD_ID.coop8]: 'andaime_4x3',
  [BUILD_ID.coop12]: 'andaime_5x4',
  [BUILD_ID.silo]: 'andaime_2x2',
}

/** The Consertos tab and what a carpentry row says (#273). In-game text in pt-BR. */
export const CARPENTRY_TEXT = {
  tab: 'Obras',
  repair: 'Consertar',
  upgrade: 'Aumentar',
  soon: 'Em breve',
  busy: 'Tio em obra',
  /** The footer's line 1: the repair and what it opens. */
  footerName: (name: string, unlock: string) => `${name} · ${unlock}`,
  /** Receipt words (the receipt's word font has capitals only). */
  ready: {
    today: 'PRONTO HOJE ÀS',
    tomorrow: 'PRONTO AMANHÃ ÀS',
    inDays: (days: number) => `PRONTO EM ${days} DIAS ÀS`,
  },
} as const

/** Each repair's name as the player reads it: its carpentry row, its piece's bubble and paper on the farm (#272). */
export const REPAIR_NAME: Readonly<Record<RepairId, string>> = {
  casinha: 'Casinha do cachorro',
  ponte: 'Ponte',
  monjolo: 'Monjolo',
  forno: 'Forno',
  estufa: 'Estufa',
  engenho: 'Engenho',
  viveiro: 'Viveiro',
  bica: 'Bica',
}

/** What a level opens, in a few words (the same words as the unlock seal, #274). */
export const REPAIR_UNLOCK_WORDS: Readonly<Record<RepairUnlock, string>> = {
  [REPAIR_UNLOCK.dog]: 'chega o cachorro',
  [REPAIR_UNLOCK.riverRoad]: 'o Rio da estrada',
  [REPAIR_UNLOCK.soon]: 'em breve',
  [REPAIR_UNLOCK.estufa3]: '9 canteiros',
  [REPAIR_UNLOCK.estufa4]: '16 canteiros',
  [REPAIR_UNLOCK.estufa5]: '25 canteiros',
  [REPAIR_UNLOCK.bica2Rows]: 'rega 2 fileiras',
  [REPAIR_UNLOCK.bica4Rows]: 'rega 4 fileiras',
  [REPAIR_UNLOCK.bicaAll]: 'rega a horta toda',
}

/**
 * Each repair's icon on its row and on its piece's bubble (Lucas 2026-12-18: the four "Em breve" ones drawn for #273;
 * the others are the letters' unlock icons until #278's art; the doghouse wears the house until its own).
 */
export const REPAIR_ICON: Readonly<Record<RepairId, string>> = {
  casinha: 'casa',
  ponte: 'desbloqueio-ponte',
  monjolo: 'monjolo',
  forno: 'forno',
  estufa: 'desbloqueio-estufa',
  engenho: 'engenho',
  viveiro: 'viveiro',
  bica: 'desbloqueio-bica',
}

/** The Consertos tab's icon. */
export const CARPENTRY_TAB_ICON = 'tabua'

/** Horizontal inset used when checking receipt widths. */
export const CARPENTRY_LOOK = { footerInset: atDensity(6) } as const

/** How taking a job feels (#273): costs fly from the HUD into the row, then the sheet closes and Tio speaks. */
export const CARPENTRY_FEEL = {
  /** The view glides so Tio's head stands this far down the screen, above the sheet. */
  tioFromTop: 0.16,
  /** Wood and stone icons that fly, at most (one per 10 below that). */
  maxMaterialsFlying: 5,
  /** After the last cost lands, the sheet closes this long after. */
  closeAfterMs: 250,
  /** Tio walks out to the village gate this fast (tiles a second), then fades away. */
  leaveTilesPerSecond: 2.4,
  fadeMs: 400,
} as const
