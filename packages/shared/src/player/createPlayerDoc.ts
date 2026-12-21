import { rodItemId, rodOf } from '../fishing/catalogue'
import { emptyBarn } from '../barn/barn'
import { emptyLayout } from '../layout/layout'
import { emptyCoop } from '../coop/coop'
import { GROWN_WILD_FIRST_ID } from '../wilds/wildIds'
import type { CharacterLook } from '../account'
import {
  NEWBIE_STEAL_PROTECTION_DAYS,
  START_ENERGY_MAX,
  START_LEVEL,
  START_MAP_ID,
  STARTING_REIS,
  START_REPUTATION,
  START_STORY_CHAPTER,
} from '../constants/player'
import { DAY_MS } from '../constants/time'
import {
  PLAYER_DOC_VERSION,
  type EpochMs,
  type FarmInfo,
  type Location,
  type PlayerDoc,
  type PlayerId,
  type ToolsState,
} from './PlayerDoc'
import { WATERING_CAN_CHARGES } from '../constants/tools'
import { GARDEN_START } from '../farming/garden'
import { TOUR_FIRST_STEP } from '../tour/firstDayTour'

export interface NewPlayer {
  id: PlayerId
  look: CharacterLook
  farm: FarmInfo
  /** Where the farmer wakes up on the first visit (the farm map's spawn). */
  spawn: Location
  now: EpochMs
}

/** The document of a player who has just created their farm. */
export function createPlayerDoc({ id, look, farm, spawn, now }: NewPlayer): PlayerDoc {
  return {
    v: PLAYER_DOC_VERSION,
    id,
    createdAt: now,
    look,
    farm,
    location: { ...spawn, mapId: spawn.mapId || START_MAP_ID },
    progress: { level: START_LEVEL, xp: 0, restedXp: 0 },
    wallet: { reis: STARTING_REIS },
    energy: { current: START_ENERGY_MAX, max: START_ENERGY_MAX, updatedAt: now, sleep: null },
    satisfiedUntil: 0,
    reputation: START_REPUTATION,
    inventory: [{ itemId: rodItemId(rodOf('bambu')), qty: 1, quality: 0 }],
    chest: [],
    tools: startTools(),
    garden: { ...GARDEN_START },
    shipping: { items: [], day: 0, lastPayout: null },
    tiles: {},
    wilds: {},
    wildGrowth: { drawnHour: null, nextId: GROWN_WILD_FIRST_ID },
    repairs: {},
    builds: [],
    buildPlan: null,
    recipes: [],
    bench: null,
    trail: { day: 0, ids: [] },
    steal: {
      protectedUntil: now + NEWBIE_STEAL_PROTECTION_DAYS * DAY_MS,
      lastStoleFrom: {},
      takenToday: { day: 0, count: 0 },
      lostToday: { day: 0, count: 0 },
      robbed: [],
    },
    story: { chapter: START_STORY_CHAPTER, seen: [] },
    mailbox: [],
    pendingLetters: [],
    mine: { day: 0, hits: {}, floor: 1, deepest: 1 },
    mineOpenedAt: null,
    seedCrate: { day: 0, stock: {} },
    fishing: { cast: null, album: {}, orders: [] },
    tour: { step: TOUR_FIRST_STEP },
    coop: emptyCoop(),
    barn: emptyBarn(),
    mealDay: 0,
    soilHour: 0,
    layout: emptyLayout(),
    donated: 0,
    orders: { day: 0, list: [] },
    gifts: { waiting: [], sentToday: { day: 0, count: 0 } },
    forge: { orders: [], delivered: [], smelts: [], smelted: [] },
  }
}

/** The wooden starting kit with a full can. */
function startTools(): ToolsState {
  return {
    tiers: { enxada: 0, regador: 0, machado: 0, picareta: 0, vara: 0, foice: 0 },
    canCharges: WATERING_CAN_CHARGES[0]!,
  }
}
