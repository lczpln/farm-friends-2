import { PROCESSOR_IDS, type ProcessorId } from '../constants/processors'
import { MILK_ITEM_OF } from '../items/barn'
import { itemName } from '../items/catalogue'
import { COOP_ITEM_ID } from '../items/coop'
import { joinNews } from '../mail/letterNews'
import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'
import type { PushWords } from './pushEvents'

/** What one notification tells of, as item ids (repeats are fine). */
export interface HarvestNews {
  /** Got ready since the last time. */
  ready: readonly string[]
  /** Will be in a moment. */
  soon: readonly string[]
  /** Told before, or seen by the player as they left. */
  waiting: readonly string[]
}

/** Past these many kinds, only how many more: a title has one line. */
const NAMED = 2
const ICON = 'colheita-192.png'
const MILKS: ReadonlySet<string> = new Set(Object.values(MILK_ITEM_OF))
const EGGS = 'os ovos'
const MILK = 'o leite'

const TEXT = {
  crops: (what: string) => `Hora de colher ${what}!`,
  eggs: `Hora de pegar ${EGGS}!`,
  milk: `Hora de tirar ${MILK}!`,
  both: `Hora de pegar ${EGGS} e ${MILK}!`,
  productsToo: { eggs: 'Os ovos também estão prontos.', milk: 'O leite também está pronto.' },
  bothToo: 'Os ovos e o leite também estão prontos.',
  soon: (what: string) => `Daqui a pouco tem ${what} também.`,
  waiting: (what: string) => `Ainda tem ${what} esperando.`,
  machines: (where: string) => `Tem coisa pronta ${where}.`,
  more: (n: number) => `mais ${n}`,
  harvestFirst: 'Colha antes que alguém pegue!',
  takeFirst: 'Pegue antes que alguém leve!',
} as const

/** What the phone says of a harvest (Lucas 2026-12-27). `machines`: see `readyMachines`. */
export function harvestWords({ ready, soon, waiting }: HarvestNews, machines: readonly string[] = []): PushWords {
  const crops = cropNames(ready)
  const eggs = ready.includes(COOP_ITEM_ID.ovo)
  const milk = ready.some((id) => MILKS.has(id))
  const products = eggs && milk ? TEXT.bothToo : eggs ? TEXT.productsToo.eggs : milk && TEXT.productsToo.milk
  const later = cropNames(soon).filter((name) => !crops.includes(name))
  const told = new Set([...crops, ...later, eggs && 'ovo', milk && 'leite'])
  const before = [...new Set(waiting.map(nameOf))].filter((name) => !told.has(name))
  const lines = [
    crops.length > 0 && products,
    later.length > 0 && TEXT.soon(named(later)),
    before.length > 0 && TEXT.waiting(named(before)),
    crops.length > 0 ? TEXT.harvestFirst : TEXT.takeFirst,
    // After the hurry, which is not about them: nobody can take these.
    machines.length > 0 && TEXT.machines(joinNews(machines)),
  ]
  return {
    title: crops.length > 0 ? TEXT.crops(named(crops)) : eggs && milk ? TEXT.both : eggs ? TEXT.eggs : TEXT.milk,
    body: lines.filter(Boolean).join(' '),
    icon: ICON,
  }
}

const IN_MACHINE: Readonly<Record<ProcessorId, string>> = { maioneseira: 'na maioneseira', prensa: 'na prensa' }

/** Where a finished job waits, as the notification says it. Nobody can take these, so they never ring by themselves.
 * The oven and the stove do (`cookingWords`), so they are not told here again. */
export function readyMachines(doc: PlayerDoc, now: EpochMs): string[] {
  const isDone = (job?: { readyAt: EpochMs } | null) => !!job && job.readyAt <= now
  return [
    isDone(doc.mill) && 'no monjolo',
    ...PROCESSOR_IDS.map(
      (id) => doc.layout.placed.some(({ frame, batch }) => frame === id && isDone(batch)) && IN_MACHINE[id],
    ),
    isDone(doc.nursery) && 'no viveiro',
    isDone(doc.bench) && 'na bancada',
  ].filter((place) => place !== false)
}

const isProduct = (itemId: string) => itemId === COOP_ITEM_ID.ovo || MILKS.has(itemId)
const nameOf = (itemId: string) => (MILKS.has(itemId) ? 'leite' : itemName(itemId).toLowerCase())
const cropNames = (itemIds: readonly string[]) => [
  ...new Set(itemIds.filter((itemId) => !isProduct(itemId)).map(nameOf)),
]

/** "milho", "milho e abóbora", "milho, abóbora e mais 3". */
function named(names: readonly string[]): string {
  const rest = names.length - NAMED
  return joinNews(rest > 0 ? [...names.slice(0, NAMED), TEXT.more(rest)] : names)
}
