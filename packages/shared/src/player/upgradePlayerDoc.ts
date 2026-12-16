import { createDocUpgrader, type DocMigration } from '../docs/upgradeDoc'
import { GROWN_WILD_FIRST_ID } from '../wilds/wildIds'
import { PLAYER_DOC_VERSION, type PlayerDoc } from './PlayerDoc'

/**
 * Crops that left the beta (#326) with their shop prices as they stood: the seed's price and the harvest's sale price per
 * unit. Frozen here, since a migration must not follow later changes of the crop list.
 */
const REMOVED_CROPS: Readonly<Record<string, { seedPrice: number; sellPrice: number }>> = {
  mandioca: { seedPrice: 1300, sellPrice: 670 },
  cana: { seedPrice: 1400, sellPrice: 960 },
  cafe: { seedPrice: 1700, sellPrice: 550 },
}
const SEED_PREFIX = 'semente-'
/** The letter that tells a player their removed crops were paid into the purse (id of a mailbox letter). */
export const REMOVED_CROPS_LETTER_ID = 'crops-after-beta'
const REMOVED_CROPS_LETTER_FROM = 'Tio Cedinho'

type RawStack = { itemId: string; quality: number; qty: number }

/** Réis for the stacks of removed crops (seeds at the seed price, harvest at the sale price); the rest stays. */
function sellRemovedStacks(stacks: readonly RawStack[]): { kept: RawStack[]; reis: number } {
  let reis = 0
  const kept: RawStack[] = []
  for (const stack of stacks) {
    const seedOf = Object.entries(REMOVED_CROPS).find(([id]) => stack.itemId === SEED_PREFIX + id)
    const sold = seedOf ? seedOf[1].seedPrice : REMOVED_CROPS[stack.itemId]?.sellPrice
    if (sold === undefined) kept.push(stack)
    else reis += sold * stack.qty
  }
  return { kept, reis }
}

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
  /**
   * 5 -> 6: cassava, sugarcane and coffee leave the beta (#326). Their seeds and harvest (bag and shipping box) are paid
   * into the purse, a plot growing one goes back to tilled soil with its seed refunded, and a letter says so.
   */
  5: (doc) => {
    const bag = sellRemovedStacks(doc.inventory as RawStack[])
    const box = doc.shipping as { items: RawStack[] }
    const boxSold = sellRemovedStacks(box.items)
    let reis = bag.reis + boxSold.reis
    let changed = reis > 0
    const tiles = Object.fromEntries(
      Object.entries(doc.tiles as Record<string, { crop: { cropId: string } | null }>).map(([key, tile]) => {
        const removed = tile.crop && REMOVED_CROPS[tile.crop.cropId]
        if (!removed) return [key, tile]
        reis += removed.seedPrice
        changed = true
        return [key, { ...tile, crop: null }]
      }),
    )
    if (!changed) return doc
    const wallet = doc.wallet as { reis: number }
    const progress = doc.progress as { seenAt?: number }
    const letter = {
      id: REMOVED_CROPS_LETTER_ID,
      from: REMOVED_CROPS_LETTER_FROM,
      receivedAt: progress.seenAt ?? (doc.createdAt as number),
      readAt: null,
    }
    return {
      ...doc,
      inventory: bag.kept,
      shipping: { ...box, items: boxSold.kept },
      tiles,
      wallet: { ...wallet, reis: wallet.reis + reis },
      mailbox: [...(doc.mailbox as unknown[]), letter],
    }
  },
  /** 6 -> 7: rocks grow by themselves on free grass (#147); the hours count from the next time the farm is seen. */
  6: (doc) => ({ ...doc, wildGrowth: { drawnHour: null, nextId: GROWN_WILD_FIRST_ID } }),
}

/** Reads a stored player doc of any known version as the current PlayerDoc. */
export const upgradePlayerDoc = createDocUpgrader<PlayerDoc>({
  kind: 'player doc',
  currentVersion: PLAYER_DOC_VERSION,
  migrations: PLAYER_DOC_MIGRATIONS,
})
