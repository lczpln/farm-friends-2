import { REPAIR_IDS } from '../constants/repairs'
import { emptyBarn } from '../barn/barn'
import { fitEnergyBar } from '../energy/energy'
import { addFarmXp } from '../progress/level'
import { newestSeedXpPerEnergy, SIDE_XP_SHARE } from '../progress/sideWork'
import { emptyLayout } from '../layout/layout'
import { emptyCoop } from '../coop/coop'
import { LETTER_KIND } from '../mail/letters'
import { createDocUpgrader, type DocMigration } from '../docs/upgradeDoc'
import { GROWN_WILD_FIRST_ID } from '../wilds/wildIds'
import { emptyStall } from '../stall/emptyStall'
import { TOUR_STEP } from '../tour/firstDayTour'
import { PLAYER_DOC_VERSION, type EnergyState, type ItemStack, type LevelProgress, type PlayerDoc } from './PlayerDoc'

/**
 * One step per old version: PLAYER_DOC_MIGRATIONS[n] turns a version-n doc into version n + 1.
 * To change the doc: bump PLAYER_DOC_VERSION, add the step here, add a case to upgradePlayerDoc.test.ts.
 * Never edit a step that has shipped; stored docs depend on it.
 */
export const PLAYER_DOC_MIGRATIONS: Readonly<Record<number, DocMigration>> = {
  /** 1 -> 2: fishing (no line in the water, empty album). */
  1: (doc) => ({ ...doc, fishing: { cast: null, album: {} } }),
  /** 2 -> 3: wild things to cut (nothing cut yet: the unused clearedPieces list goes) and the wooden scythe. */
  2: (doc) => {
    const upgraded: Record<string, unknown> = { ...doc, wilds: {} }
    delete upgraded.clearedPieces
    const tools = doc.tools as { tiers: Record<string, number> }
    return { ...upgraded, tools: { ...tools, tiers: { ...tools.tiers, foice: 0 } } }
  },
  /** 3 -> 4: Danilo's note (Lucas 2026-12-11): a payout remembers what was taken; an old one counts as told. */
  3: (doc) => {
    const shipping = doc.shipping as { lastPayout: Record<string, unknown> | null }
    const lastPayout = shipping.lastPayout && { ...shipping.lastPayout, items: [], seen: true }
    return { ...doc, shipping: { ...shipping, lastPayout } }
  },
  /** 4 -> 5: every wild thing stands at the map's own spot (#146), so nothing moves for current players. */
  4: (doc) => {
    const wilds = doc.wilds as Record<string, Record<string, unknown>>
    const upgraded = Object.fromEntries(Object.entries(wilds).map(([id, state]) => [id, { ...state, at: null }]))
    return { ...doc, wilds: upgraded }
  },
  /** 5 -> 6: wild things grow on free grass (#147); the count of hours starts the next time the farm is seen. */
  5: (doc) => ({ ...doc, wildGrowth: { drawnHour: null, nextId: GROWN_WILD_FIRST_ID } }),
  /** 6 -> 7: the mine (#179): no rock hit yet. */
  6: (doc) => ({ ...doc, mine: { day: 0, hits: {} } }),
  /** 7 -> 8: Tia Lurdinha's seed crate (#135): nothing drawn yet, the first settle draws today's seeds. */
  7: (doc) => ({ ...doc, seedCrate: { day: 0, stock: {} } }),
  /** 8 -> 9: Tio Cedinho's first-day tour (#137): whoever already played never sees it. */
  8: (doc) => ({ ...doc, tour: { step: TOUR_STEP.done } }),
  /** 9 -> 10: the chicken coop (#228): not built yet. */
  9: (doc) => ({ ...doc, coop: { ...emptyCoop(), mealDay: 0 } }),
  /** 10 -> 11: the barn (#241), not built yet; the coop's night-meal day becomes the whole farm's. */
  10: (doc) => {
    const { mealDay, ...coop } = doc.coop as { mealDay: number }
    return { ...doc, coop, barn: emptyBarn(), mealDay }
  },
  /** 11 -> 12: the farm's layout (#257): nothing moved, nothing placed. */
  11: (doc) => ({ ...doc, layout: emptyLayout() }),
  /** 12 -> 13: the chapel's donation box (#174): nothing given yet. */
  12: (doc) => ({ ...doc, donated: 0 }),
  /** 13 -> 14: crop theft (#191): nobody took anything while the player was away. */
  13: (doc) => ({ ...doc, steal: { ...(doc.steal as object), robbed: [] } }),
  /** 14 -> 15: gifts between friends (#195): nothing sent yet. */
  14: (doc) => ({ ...doc, gifts: { sentToday: { day: 0, count: 0 } } }),
  /** 15 -> 16: night orders at the forge (#171): nothing ordered. */
  15: (doc) => ({ ...doc, forge: { orders: [], delivered: [] } }),
  /** 16 -> 17: the village order board (#194): nothing drawn yet. */
  16: (doc) => ({ ...doc, orders: { day: 0, list: [] } }),
  /** 17 -> 18: smelting at the forge (#173): no ore left with Dona Cida. */
  17: (doc) => ({ ...doc, forge: { ...(doc.forge as object), smelts: [], smelted: [] } }),
  /** 18 -> 19: one Nível, no crafts (#404): the pesca craft's XP turns into farm XP, cozinha (never built) goes. */
  18: (doc) => {
    const { crafts, ...upgraded } = doc as { crafts?: { pesca?: { xp: number } } } & Record<string, unknown>
    const progress = { ...(upgraded.progress as LevelProgress) }
    const energy = { ...(upgraded.energy as EnergyState) }
    addFarmXp(progress, pescaConversionXp(crafts?.pesca?.xp ?? 0, progress.level))
    // Pure: the bar is fitted at the doc's own last energy time, so nothing regenerates in the step.
    fitEnergyBar(energy, progress.level, energy.updatedAt)
    return { ...upgraded, progress, energy }
  },
  /** 19 -> 20: letters (#289): an old letter becomes an unlock letter with nothing on its seal; none waits. */
  19: (doc) => {
    const mailbox = (doc.mailbox as Record<string, unknown>[]).map((letter) => ({
      ...letter,
      kind: LETTER_KIND.unlock,
      unlocks: [],
    }))
    return { ...doc, mailbox, pendingLetters: [] }
  },
  /** 20 -> 21: the Bolsa's limit and the Baú (#410): see `limitOldBag`. */
  20: (doc) => ({ ...doc, ...limitOldBag(doc.inventory as ItemStack[]) }),
  /** 21 -> 22: the weather acts on the soil's water (#302): never settled, so the first settle only starts counting. */
  21: (doc) => ({ ...doc, soilHour: 0 }),
  /** 22 -> 23: Tio Cedinho's builds take real hours (#242): none under way. */
  22: (doc) => ({ ...doc, builds: [] }),
  /** 23 -> 24: repairs are levels (#271): a done repair is level 1, a working one is a job that ends when it did. */
  23: (doc) => upgradeRepairs(doc),
  /** 24 -> 25: the trail keeps the day's suggested neighbours (#337): none picked yet. */
  24: (doc) => ({ ...doc, trail: { day: 0, ids: [] } }),
  /** 25 -> 26: the mine keeps the player's floor (#183): everyone was on the first, the only one with a way in. */
  25: (doc) => ({ ...doc, mine: { ...(doc.mine as object), floor: 1 } }),
  /**
   * 26 -> 27: the mine opens with Dona Cida's letter (#184): nobody has read it yet; the deepest floor reached is the
   * floor they are on (the stair only goes down, so it is the deepest they could have reached).
   */
  26: (doc) => ({
    ...doc,
    mineOpenedAt: null,
    mine: { ...(doc.mine as object), deepest: (doc.mine as { floor: number }).floor },
  }),
  27: (doc) => ({ ...doc, gifts: { ...(doc.gifts as object), waiting: [] } }),
  /** 28 -> 29: the starter rod and any legacy equipped upgrade now occupy real slots.
   * Append without displacing anything, even in a full Bolsa. Keep stored rods where they are. */
  28: (doc) => {
    const inventory = [...(doc.inventory as ItemStack[])]
    const chest = doc.chest as ItemStack[]
    const { vara } = (doc.tools as { tiers: { vara: number } }).tiers
    const rods = ['ferramenta-vara', 'ferramenta-vara-bronze', 'ferramenta-vara-prata', 'ferramenta-vara-ouro']
    for (const itemId of [rods[0], rods[vara]]) {
      if (itemId && !inventory.some((s) => s.itemId === itemId) && !chest.some((s) => s.itemId === itemId))
        inventory.push({ itemId, qty: 1, quality: 0 })
    }
    return { ...doc, inventory }
  },
  /** 29 -> 30: no night orders placed at Ana’s yet. */
  29: (doc) => ({ ...doc, fishing: { ...(doc.fishing as object), orders: [] } }),
  /** 30 -> 31: no unpaid construction plan waiting at the farm. */
  30: (doc) => ({ ...doc, buildPlan: null }),
  /** 31 -> 32: no learned machine recipes or active crafts yet. */
  31: (doc) => ({ ...doc, recipes: [], bench: null }),
  /** 32 -> 33: no restoration announcements received yet (#176). */
  32: (doc) => ({ ...doc, villageRestorationsSeen: 0 }),
  /** 33 -> 34: voice chat (#662): nobody muted. */
  33: (doc) => ({ ...doc, voiceMutes: [] }),
  /** 34 -> 35: reputation starts to move (#646); a theft visit under way owes nothing for what it already took. */
  34: (doc) => {
    const steal = doc.steal as { visit?: object }
    return {
      ...doc,
      reputationDay: 0,
      gifts: { ...(doc.gifts as object), creditedToday: { day: 0, ids: [] } },
      steal: steal.visit ? { ...steal, visit: { ...steal.visit, thefts: 0 } } : steal,
    }
  },
  /** 35 -> 36: the rested XP jar on the porch (#206), empty and not explained yet. */
  35: (doc) => ({ ...doc, progress: { ...(doc.progress as object), jar: { hours: 0, told: false } } }),
  /** 36 -> 37: the Baú may grow (#409); no step paid yet. */
  36: (doc) => ({ ...doc, chestLevel: 0 }),
  /** 37 -> 38: marks of broken rocks last a day. When the older rocks broke is unknown: their ground is grass again. */
  37: (doc) => ({ ...doc, rockMarks: [] }),
  /** 38 -> 39: the stall at the gate (#756): nothing on it. */
  38: (doc) => ({ ...doc, stall: emptyStall() }),
  /** 39 -> 40: an empty oven and no known last meal. Preserve any active satiety deadline. */
  39: (doc) => ({ ...doc, lastMeal: null }),
  /** 40 -> 41: the werewolf has never visited. */
  40: (doc) => ({ ...doc, werewolfSeen: null }),
  /** 41 -> 42: what is ordered from Dona Cida comes in the mailbox; the notes on what came before are gone. */
  41: (doc) => {
    const { orders, smelts } = doc.forge as Record<string, unknown>
    return { ...doc, forge: { orders, smelts } }
  },
  /** 42 -> 43: no marsh node was gathered and no clinic visit is pending on an old save. */
  42: (doc) => ({ ...doc, brejoGathered: {} }),
  /** 43 -> 44: existing rescue receipts never acquire the new pending charge flag. */
  43: (doc) => doc,
  /** 44 -> 45: the horses of #888, none bought yet. */
  44: (doc) => ({ ...doc, horses: { owned: [], out: null } }),
  /** 45 -> 46: nothing was ordered yet from what Dona Cida makes besides tools. */
  45: (doc) => ({ ...doc, forge: { ...(doc.forge as object), crafts: [] } }),
  /** 46 -> 47: the good luck powder (#359): none thrown, none received. */
  46: (doc) => ({ ...doc, luck: { thrown: {}, received: { day: 0, count: 0 } } }),
  /** 47 -> 48: who threw it while the player was away, for Danilo's note: nobody yet. */
  47: (doc) => ({ ...doc, luck: { ...(doc.luck as object), whileAway: [] } }),
  /** 48 -> 49: the queue of dishes: what was in the oven or on the stove is its first one, no step paid yet. */
  48: ({ oven, stove, ...doc }) => ({
    ...doc,
    cooking: {
      oven: { level: 0, dishes: oven ? [oven] : [] },
      stove: { level: 0, dishes: stove ? [stove] : [] },
    },
  }),
  /** 49 -> 50: the cheese press is one of several machines (#955): its milk is the item of its batch. */
  49: (doc) => {
    const layout = doc.layout as { placed: { press?: { milk: string } | null }[] }
    const placed = layout.placed.map(({ press, ...piece }) => {
      if (!press) return piece
      const { milk, ...times } = press
      return { ...piece, batch: { itemId: milk, ...times } }
    })
    return { ...doc, layout: { ...layout, placed } }
  },
}

/**
 * Repairs renamed since version 23: the fence repair is the doghouse now (Lucas 2026-12-18, #272). No later doc can hold
 * the old id: nothing ordered a repair before the carpentry (#273) shipped with the new one.
 */
const RENAMED_REPAIRS: Readonly<Record<string, string>> = { cerca: 'casinha' }

/** The repairs of a version 23 doc as levels and jobs: only the repairs that exist today are kept. */
function upgradeRepairs(doc: Record<string, unknown>): Record<string, unknown> {
  const old = doc.repairs as Record<string, { status: string; finishesAt?: number }>
  const repairs: Record<string, number> = {}
  const builds = [...(doc.builds as Record<string, unknown>[])]
  for (const [oldId, state] of Object.entries(old)) {
    const id = RENAMED_REPAIRS[oldId] ?? oldId
    if (!(REPAIR_IDS as readonly string[]).includes(id)) continue
    if (state.status === 'done') repairs[id] = 1
    else if (builds.length === 0) {
      const finishesAt = state.finishesAt ?? 0
      builds.push({
        id: 1,
        what: { repair: id, level: 1 },
        place: null,
        startedAt: finishesAt,
        readyAt: finishesAt,
        helpers: [],
      })
    }
  }
  return { ...doc, repairs, builds }
}

/** The limits as #410 shipped them: frozen here, since a migration step never changes (later growth is #409's). */
const V21_LIMITS = { bagSlots: 20, chestSlots: 20, stackMax: 99 } as const

/**
 * An old Bolsa under the limit of #410, losing nothing: stacks over `stackMax` split, the slots past `bagSlots` go
 * into the new Baú while it has room, and the rest stays in the Bolsa over its limit (nothing new comes in until it is
 * back under it).
 */
export function limitOldBag(old: readonly ItemStack[]): { inventory: ItemStack[]; chest: ItemStack[] } {
  const split: ItemStack[] = []
  for (const { itemId, quality, qty } of old) {
    for (let left = qty; left > 0; left -= V21_LIMITS.stackMax) {
      split.push({ itemId, quality, qty: Math.min(left, V21_LIMITS.stackMax) })
    }
  }
  const inventory = split.slice(0, V21_LIMITS.bagSlots)
  const overflow = split.slice(V21_LIMITS.bagSlots)
  const chest = overflow.slice(0, V21_LIMITS.chestSlots)
  inventory.push(...overflow.slice(V21_LIMITS.chestSlots))
  return { inventory, chest }
}

/** The side share before #404, when casting gave the pesca craft 0.35 XP per energy and the Nível this share. */
const PRE_404_SIDE_XP_SHARE = 0.1
/** Pesca craft XP per energy before #404: the craft's XP over it is about the energy spent fishing. */
const PRE_404_PESCA_XP_PER_ENERGY = 0.35

/**
 * The farm XP a player's pesca craft XP is worth now (#404): the energy they spent fishing (a little high, since catch
 * bonuses are in the craft XP, in the player's favour) times the side share they did not get yet, at their Nível.
 */
export function pescaConversionXp(pescaXp: number, level: number): number {
  const energy = pescaXp / PRE_404_PESCA_XP_PER_ENERGY
  return (SIDE_XP_SHARE - PRE_404_SIDE_XP_SHARE) * energy * newestSeedXpPerEnergy(level)
}

/** Reads a stored player doc of any known version as the current PlayerDoc. */
export const upgradePlayerDoc = createDocUpgrader<PlayerDoc>({
  kind: 'player doc',
  currentVersion: PLAYER_DOC_VERSION,
  migrations: PLAYER_DOC_MIGRATIONS,
})
