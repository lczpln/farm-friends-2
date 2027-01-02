import {
  BODY_DEED,
  CELL_DEED,
  THING_DEED,
  WILD_DEED,
  type CellDeedAction,
  type DeedAction,
  type WildDeedAction,
} from '@ff2/shared'
import { SOUND } from './audio'
import { MILK_MS } from './barn'
import { CHARACTER_CYCLE, type CharacterCycle } from './character'
import { CHEST } from './chest'
import { FEED_THROW } from './coop'
import { EFFECT, WORK_LOOK, WORK_SOUND, type EffectArt, type WorkArc } from './effects'
import { OTHERS_FISHING } from './fishing'
import { WHISTLE_BLOW } from './horses'
import { ACTION, WORK_DURATION_MS, WORK_IMPACT_MS } from './interaction'
import { LUCK_THROW } from './luck'
import { MEAL_SHOW } from './meals'
import { chopFeelOf, ROCK_HIT_FEEL, SLASH_FEEL, WILD_SWING, type WildAction } from './wilds'

/** How an action looks and sounds when somebody else does it. */
export interface DeedLook {
  /** What they do with their body; none where they only stand at the thing. */
  swing?: { cycle: CharacterCycle; durationMs: number; impactMs: number }
  /** The pause on the bite. */
  holdMs?: (isLast: boolean) => number
  /** What is in their hands until then. */
  inHands?: EffectArt
  /** What they throw from the hand or the can onto the cell. */
  arc?: WorkArc
  /** They throw good luck powder on it, which flies in a way of its own. */
  isPowder?: true
  /** What it is seen and heard doing on a map that shows nothing more of it. */
  effect?: EffectArt
  sound?: string
  /** Heard this long before the tool gets there. */
  soundBefore?: { sound: string; leadMs: number }
  /** Done with a tap from wherever they stand: their body has no part in it, so they walk on. */
  isFromAfar?: boolean
  /** Nothing on the map changes with it, so on a map that has not loaded its cycle it starts once that is there. */
  waitsForDrawings?: boolean
}

const wildLook = (action: WildAction, look: Omit<DeedLook, 'swing'>): DeedLook => ({
  swing: WILD_SWING[action],
  ...look,
})
/** Work on the ground looks as it does to whoever does it. */
const cellLook = (action: keyof typeof WORK_SOUND): DeedLook => {
  const { cycle, effect, arc } = WORK_LOOK[action]!
  const swing = { cycle, durationMs: WORK_DURATION_MS, impactMs: WORK_IMPACT_MS[action]! }
  return { swing, effect, arc, sound: WORK_SOUND[action] }
}

const WILD_LOOK: Readonly<Record<WildDeedAction, DeedLook>> = {
  [WILD_DEED.chop]: wildLook(ACTION.chop, {
    holdMs: (isLast) => chopFeelOf(isLast).holdMs,
    effect: EFFECT.chips,
    sound: SOUND.chop,
  }),
  [WILD_DEED.mine]: wildLook(ACTION.mine, {
    holdMs: () => ROCK_HIT_FEEL.holdMs,
    effect: EFFECT.stoneChips,
    sound: SOUND.pickaxe,
  }),
  [WILD_DEED.cut]: wildLook(ACTION.cut, {
    holdMs: () => SLASH_FEEL.holdMs,
    effect: EFFECT.weedCut,
    sound: SOUND.scythe,
  }),
  [WILD_DEED.gather]: wildLook(ACTION.gather, { effect: EFFECT.stepDust, sound: SOUND.harvest }),
}

const CELL_LOOK: Readonly<Record<CellDeedAction, DeedLook>> = {
  [CELL_DEED.till]: cellLook(ACTION.till),
  [CELL_DEED.water]: cellLook(ACTION.water),
  [CELL_DEED.plant]: cellLook(ACTION.plant),
  [CELL_DEED.harvest]: cellLook(ACTION.harvest),
  [CELL_DEED.plantTree]: cellLook(ACTION.plantTree),
  /** Told as the powder leaves the hands. */
  [CELL_DEED.wishLuck]: {
    swing: { cycle: LUCK_THROW.cycle, durationMs: LUCK_THROW.ms, impactMs: LUCK_THROW.impactMs },
    inHands: LUCK_THROW.inHands,
    isPowder: true,
    sound: LUCK_THROW.sound,
    soundBefore: LUCK_THROW.swish,
  },
}

/** Every action there is, so one added to the game cannot be left unseen. */
export const DEED_LOOK: Readonly<Record<DeedAction, DeedLook>> = {
  ...WILD_LOOK,
  ...CELL_LOOK,
  [THING_DEED.refill]: { sound: SOUND.water },
  /** The handful of grain is in the trough at the end. */
  [THING_DEED.feed]: {
    swing: {
      cycle: CHARACTER_CYCLE.plant,
      durationMs: WORK_DURATION_MS,
      impactMs: FEED_THROW.afterMs + FEED_THROW.flightMs,
    },
  },
  [THING_DEED.milk]: { swing: { cycle: CHARACTER_CYCLE.milk, durationMs: MILK_MS, impactMs: MILK_MS } },
  [THING_DEED.takeEgg]: { sound: 'ovo_pegar' },
  [THING_DEED.grind]: { sound: 'moedor' },
  /** Each machine has a sound of its own (`farm/OthersOnFarm`). */
  [THING_DEED.fillMachine]: {},
  [THING_DEED.emptyMachine]: {},
  [THING_DEED.sowNursery]: { sound: SOUND.toolStowed },
  [THING_DEED.takeSapling]: { sound: SOUND.toolTaken },
  [THING_DEED.millCorn]: { sound: SOUND.toolStowed },
  [THING_DEED.takeFlour]: { sound: SOUND.toolTaken },
  [THING_DEED.bake]: { sound: SOUND.toolStowed },
  [THING_DEED.takeBatch]: { sound: SOUND.toolTaken },
  [THING_DEED.craftMachine]: { sound: SOUND.toolStowed },
  [THING_DEED.takeMachine]: { sound: SOUND.toolTaken },
  [THING_DEED.useChest]: { sound: CHEST.sounds.open },
  [THING_DEED.donate]: { sound: SOUND.coin },
  /** Their body is on the stretcher meanwhile (`world/brejo/WatchedSession`). */
  [THING_DEED.acupuncture]: { sound: SOUND.lieDown },
  [THING_DEED.ringCrystal]: { sound: SOUND.crystalTall, isFromAfar: true },
  /** Told at its first note, as the horse sets off: the cycle is played from its start all the same. */
  [BODY_DEED.whistle]: {
    swing: { cycle: CHARACTER_CYCLE.whistle, durationMs: WHISTLE_BLOW.ms, impactMs: WHISTLE_BLOW.notesMs[0] },
    sound: SOUND.horseWhistle,
  },
  /** The farm plays the bite, as its sound goes by the dish (`farm/OthersOnFarm`). */
  [BODY_DEED.eat]: {
    swing: { cycle: CHARACTER_CYCLE.eat, durationMs: MEAL_SHOW.ms + MEAL_SHOW.biteHoldMs, impactMs: MEAL_SHOW.biteMs },
    holdMs: () => MEAL_SHOW.biteHoldMs,
    waitsForDrawings: true,
  },
  /** The sticker alone (`reactions/SceneReactions`): whatever they are at goes on. */
  [BODY_DEED.react]: { isFromAfar: true },
}

/** How others are seen at work, whatever they do. */
export const OTHERS_AT_WORK = {
  /** Where a raised tool goes over them (world px from their foot): their name keeps off it, as off a rod. */
  tool: OTHERS_FISHING.rod,
  /** Their swing starts this long after the room tells of it: the name over them has gone by then. */
  nameLeadMs: OTHERS_FISHING.castLeadMs,
  /** After a swing the name stays off this long, so it does not come and go between two blows. */
  restMs: 600,
  /** Of the blows that land within `withinMs`, only so many are heard; one that brings a thing down always is. */
  heard: { most: 2, withinMs: 250 },
  /** Somebody at the chest: the lid falls this long after the last thing went in or out. */
  lidMs: 2_500,
  /** What goes between their hands and a machine, an animal or a box (scale of its icon). */
  itemScale: 0.6,
  /** A crop against wet soil and a coin are seen only a little bigger. */
  smallItemScale: 0.75,
} as const

/** What others hold in each cycle, at the tier they own. */
export const TOOL_OF_CYCLE = {
  [CHARACTER_CYCLE.chop]: 'machado',
  [CHARACTER_CYCLE.mine]: 'picareta',
  [CHARACTER_CYCLE.fish]: 'vara',
  [CHARACTER_CYCLE.till]: 'enxada',
  [CHARACTER_CYCLE.water]: 'regador',
} as const satisfies Partial<Record<CharacterCycle, string>>
