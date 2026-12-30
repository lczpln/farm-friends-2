import { rodItemId, rodOf } from '../fishing/catalogue'
import { emptyBarn } from '../barn/barn'
import { emptyLayout } from '../layout/layout'
import { emptyCoop } from '../coop/coop'
import { GROWN_WILD_FIRST_ID } from '../wilds/wildIds'
import type { CharacterLook } from '../account'
import {
  START_ENERGY_MAX,
  START_LEVEL,
  START_MAP_ID,
  STARTING_REIS,
  START_REPUTATION,
  START_STORY_CHAPTER,
} from '../constants/player'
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
import { emptyStall } from '../stall/emptyStall'
import { emptyJar } from '../progress/rested'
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
    brejoGathered: {},
    progress: { level: START_LEVEL, xp: 0, restedXp: 0, jar: emptyJar() },
    wallet: { reis: STARTING_REIS },
    energy: { current: START_ENERGY_MAX, max: START_ENERGY_MAX, updatedAt: now, sleep: null },
    satisfiedUntil: 0,
    lastMeal: null,
    reputation: START_REPUTATION,
    reputationDay: 0,
    inventory: [{ itemId: rodItemId(rodOf('bambu')), qty: 1, quality: 0 }],
    chest: [],
    chestLevel: 0,
    cooking: { oven: { level: 0, dishes: [] }, stove: { level: 0, dishes: [] } },
    tools: startTools(),
    garden: { ...GARDEN_START },
    shipping: { items: [], day: 0, lastPayout: null },
    tiles: {},
    wilds: {},
    werewolfSeen: null,
    wildGrowth: { drawnHour: null, nextId: GROWN_WILD_FIRST_ID },
    rockMarks: [],
    repairs: {},
    builds: [],
    buildPlan: null,
    recipes: [],
    bench: null,
    trail: { day: 0, ids: [] },
    steal: {
      lastStoleFrom: {},
      takenToday: { day: 0, count: 0 },
      lostToday: { day: 0, count: 0 },
      robbed: [],
    },
    luck: { thrown: {}, received: { day: 0, count: 0 }, whileAway: [] },
    story: { chapter: START_STORY_CHAPTER, seen: [] },
    voiceMutes: [],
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
    villageRestorationsSeen: 0,
    orders: { day: 0, list: [] },
    gifts: { waiting: [], sentToday: { day: 0, count: 0 }, creditedToday: { day: 0, ids: [] } },
    forge: { orders: [], smelts: [], crafts: [] },
    stall: emptyStall(),
    horses: { owned: [], out: null },
  }
}

/** The wooden starting kit with a full can. */
function startTools(): ToolsState {
  return {
    tiers: { enxada: 0, regador: 0, machado: 0, picareta: 0, vara: 0, foice: 0 },
    canCharges: WATERING_CAN_CHARGES[0]!,
  }
}
