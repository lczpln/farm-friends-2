import {
  GARDEN_START,
  GARDEN_MARGIN_CELLS,
  isBarnBuildId,
  isHouseRenovation,
  tileToWorld,
  vec2,
  type BuildWhat,
  type Vec2,
  BUILD_ID,
  type PlacedBuildId,
  REPAIR_UNLOCK,
  atDensity,
  type HouseWorkSite,
  type RepairId,
  type RepairUnlock,
} from '@ff2/shared'

/** The barn grows backwards while its door stays fixed. Its scaffold is centred over the occupied rectangle. */
export function scaffoldFoot(at: Vec2, what: PlacedBuildId) {
  if (what === BUILD_ID.secondGarden)
    return tileToWorld(
      at.x + (GARDEN_START.cols + GARDEN_MARGIN_CELLS) / 2,
      at.y + (GARDEN_START.rows + GARDEN_MARGIN_CELLS) / 2,
      vec2(),
    )
  const shift = what === BUILD_ID.barn12 ? 1 : what === BUILD_ID.barn8 ? 0.5 : 0
  return tileToWorld(at.x, at.y - shift, vec2())
}

/** All three roofs have their visible centre seven design pixels to the right of the scaffold's foot.
 * The frame's transparent padding is asymmetric, so centring its bounds cuts the eaves off on phones. */
export function buildingCentre(what: unknown, at: Vec2) {
  if (what === BUILD_ID.secondGarden) return scaffoldFoot(at, what)
  const foot = tileToWorld(at.x, at.y, vec2())
  if (isBarnBuildId(what)) foot.x = scaffoldFoot(at, what).x + atDensity(7)
  return foot
}

/** The view of a finished work, in art px: how far over its foot, and how far off the seal over it may be at a side. */
const FINISH_VIEW = { above: { barn: atDensity(33), house: atDensity(38), other: atDensity(21) }, aside: atDensity(34) }

/**
 * What the view rests on as Tio finishes a work, given its place (tiles). The farmhouse's place is only where he worked on
 * it: the view goes from there towards the house's own `house`, as far as the seal over the place stays in sight (#201).
 */
export function finishView(what: BuildWhat, at: Vec2, house: Vec2): Vec2 {
  const { above, aside } = FINISH_VIEW
  const { x, y } = buildingCentre(what, at)
  if (!isHouseRenovation(what)) return vec2(x, y - (isBarnBuildId(what) ? above.barn : above.other))
  const foot = tileToWorld(house.x, house.y, vec2())
  return vec2(Math.max(x - aside, Math.min(x + aside, foot.x)), foot.y - above.house)
}

export const SCAFFOLD: Record<PlacedBuildId, string> = {
  [BUILD_ID.coop4]: 'andaime_3x3',
  [BUILD_ID.coop8]: 'andaime_4x3',
  [BUILD_ID.coop12]: 'andaime_5x4',
  [BUILD_ID.barn4]: 'andaime_4x3',
  [BUILD_ID.barn8]: 'andaime_5x4',
  [BUILD_ID.barn12]: 'andaime_6x5',
  [BUILD_ID.workbench]: 'andaime_2x1',
  [BUILD_ID.secondGarden]: 'andaime_4x4',
  [BUILD_ID.silo]: 'andaime_2x2',
}

/** The farmhouse's scaffold is no piece of the map (#201): the id it takes taps and casts its shadow under. */
export const HOUSE_SCAFFOLD_ID = -1300

/** The frame of the farmhouse's scaffold where it fits today; undefined where none does. */
export function houseScaffoldFrame({ scaffold }: HouseWorkSite): string | undefined {
  return scaffold ? `andaime_${scaffold.x}x${scaffold.y}` : undefined
}

/**
 * How a finished work shows after Tio's last blow: it springs up `from` this much of its size, out of the blow's dust and
 * a flash this strong. The farmhouse was there all along and fills the view, so it only gives a start under half the
 * flash, and the change waits `dustMs` for the dust to hide it.
 */
const REVEAL = {
  building: { from: 0.85, flash: 1, dustMs: 0 },
  house: { from: 0.96, flash: 0.5, dustMs: 220 },
} as const
export const REVEAL_MS = 460

export function revealOf(what: BuildWhat) {
  return isHouseRenovation(what) ? REVEAL.house : REVEAL.building
}

/** The Consertos tab and what a carpentry row says (#273). In-game text in pt-BR. */
export const CARPENTRY_TEXT = {
  tab: 'Obras',
  confirmOnFarm: 'CONFIRME NA FAZENDA',
  construct: 'Construir',
  repair: 'Consertar',
  upgrade: 'Aumentar',
  soon: 'Em breve',
  busy: 'Tio em obra',
  /** Over the model of the house (#201): what it shows. */
  house: { next: 'Próximo cômodo', running: 'Em obra', done: 'A casa hoje' },
  /** On the plank of a room that stands. */
  built: 'Pronta',
  /** The footer's line 1: the repair and what it opens. */
  footerName: (name: string, unlock: string) => `${name} · ${unlock}`,
  /** When it is done, in the receipt's row under how long it takes: short enough that no letter is squeezed. */
  ready: {
    today: 'Hoje às',
    tomorrow: 'Amanhã às',
    inDays: (days: number) => `Em ${days} dias,`,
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
  estacao: 'Estação do tempo',
  casa: 'Casa',
}

/** The room each renovation of the farmhouse brings (#201), first to last, and the icon that stands for it. */
export const HOUSE_ROOMS = [{ name: 'Cozinha', icon: 'desbloqueio-cozinha' }] as const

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

/** Each repair's icon on its row and on its piece's bubble. Its upgrades keep it; the unlock letters have their own. */
export const REPAIR_ICON: Readonly<Record<RepairId, string>> = {
  casinha: 'reparo-casinha',
  ponte: 'reparo-ponte',
  monjolo: 'monjolo',
  forno: 'forno',
  estufa: 'reparo-estufa',
  engenho: 'engenho',
  viveiro: 'viveiro',
  bica: 'reparo-bica',
  estacao: 'barometro',
  casa: 'casa',
}

/** The Consertos tab's icon. */
export const CARPENTRY_TAB_ICON = 'tabua'

/** Horizontal inset used when checking receipt widths. */
export const CARPENTRY_LOOK = { footerInset: atDensity(6) } as const

/** Tio's model of the house on the paper (#201), in screen art px from the middle of the house. */
export const HOUSE_MODEL_LOOK = {
  /** Along the kitchen's two front edges, dust flies out as it lands: to the left of the screen, then to the right. */
  dustAt: [
    { x: atDensity(1), y: atDensity(20), side: -1 },
    { x: atDensity(9), y: atDensity(24), side: -1 },
    { x: atDensity(20), y: atDensity(24), side: 1 },
    { x: atDensity(30), y: atDensity(19), side: 1 },
  ],
  /** What is paid for the kitchen goes into it here. */
  target: { x: atDensity(22), y: atDensity(8) },
} as const

/** The kitchen falling into the model (#201): once the sheet is still, with one small hop, the board giving under it. */
export const HOUSE_MODEL_FEEL = {
  waitMs: 340,
  from: atDensity(38),
  dropMs: 300,
  /** It comes into sight over this much of the fall. */
  fadePx: atDensity(6),
  give: atDensity(1),
  giveMs: 50,
  hop: atDensity(3),
  hopMs: 90,
  /** How far off the board the dust goes. */
  dust: { x: atDensity(7), y: atDensity(3), ms: 380 },
  secondKnock: { semitones: 3, gain: 0.45 },
} as const

/** How taking a job feels (#273): costs fly from the HUD into the row, then the sheet closes and Tio speaks. */
export const CARPENTRY_FEEL = {
  /** The view glides so Tio's head stands this far down the screen, above the sheet. */
  tioFromTop: 0.16,
  /** Wood and stone icons that fly, at most (one per 10 below that). */
  maxMaterialsFlying: 5,
  /** After the last cost lands, the sheet closes this long after. */
  closeAfterMs: 80,
  /** Tio walks out to the village gate this fast (tiles a second), then fades away. */
  leaveTilesPerSecond: 2.4,
  fadeMs: 400,
} as const
