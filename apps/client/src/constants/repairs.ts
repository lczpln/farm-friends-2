import { BAR_ITEM_ID, atDensity, MATERIAL_ID, REPAIR_UNLOCK, type RepairUnlock } from '@ff2/shared'
import { COIN_ICON, PAPER_INK } from './ui'

/** The icons of a repair's cost on its paper: réis, wood, stone. */
export const REPAIR_COST_ICON = {
  reis: COIN_ICON,
  wood: MATERIAL_ID.lenha,
  stone: MATERIAL_ID.pedra,
  bars: BAR_ITEM_ID.copper,
} as const

/** What the repair paper says (pt-BR; the Tio line is the issue's, #205). */
export const REPAIR_TEXT = {
  tio: 'O Tio Cedinho conserta isso. Fala com ele na carpintaria.',
  soon: 'Em breve',
  nivel: (nivel: number) => `Nível ${nivel}`,
  hours: (hours: number) => `${hours} h`,
  working: 'O Tio Cedinho está trabalhando nisso.',
  done: 'O Tio Cedinho já consertou.',
  stationDone: 'Todos os instrumentos estão instalados.',
  stationUpgrade: 'Pede a melhoria na carpintaria do Tio Cedinho.',
} as const

/**
 * What a repair's next level brings, said on its paper before Tio's line (Lucas 2026-12-18: the fence's paper must tell
 * why mending it brings the dog). Unlocks without a line here say nothing more.
 */
export const REPAIR_UNLOCK_TEXT: Readonly<Partial<Record<RepairUnlock, string>>> = {
  [REPAIR_UNLOCK.dog]: 'Vem um filhote para guardar a fazenda.',
  [REPAIR_UNLOCK.riverRoad]: 'Abre a passagem para o Rio da estrada.',
  [REPAIR_UNLOCK.estufa3]: 'Uma estufa com 9 canteiros.',
  [REPAIR_UNLOCK.estufa4]: 'A estufa cresce para 16 canteiros.',
  [REPAIR_UNLOCK.estufa5]: 'A estufa cresce para 25 canteiros.',
  [REPAIR_UNLOCK.bica2Rows]: 'A bica rega 2 fileiras da horta às 5h.',
  [REPAIR_UNLOCK.bica4Rows]: 'A bica rega 4 fileiras da horta às 5h.',
  [REPAIR_UNLOCK.barometer]: 'O barômetro mostra a chance de chuva.',
  [REPAIR_UNLOCK.gauge]: 'O pluviômetro mede a chuva de hoje e dos últimos 7 dias.',
  [REPAIR_UNLOCK.hygrometer]: 'O higrômetro mostra a umidade e quanto dura a rega.',
  [REPAIR_UNLOCK.bicaAll]: 'A bica rega a horta toda às 5h.',
}

/** The repair paper over a tapped broken piece (#272). */
export const REPAIR_NOTE = {
  width: atDensity(140),
  padding: atDensity(7),
  /** Between the name, the cost row and the line under it. */
  lineGap: atDensity(4),
  /** Between an icon and its number, and between two costs. */
  iconGap: atDensity(1),
  costGap: atDensity(5),
  ink: PAPER_INK,
  /** A cost the player's Nível does not reach yet shows this faint. */
  greyAlpha: 0.45,
  /** The paper's foot stands this far over the piece's top (screen px). */
  abovePiece: atDensity(6),
  /** It goes away after this long, or on the next tap. */
  holdMs: 6000,
  /** It fades in over this long. */
  fadeMs: 150,
} as const
