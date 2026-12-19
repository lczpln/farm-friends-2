import type { PlayerDoc, RepairId } from '@ff2/shared'
import {
  CARPENTRY_TAB_ICON,
  CARPENTRY_TEXT,
  REPAIR_NAME,
  REPAIR_ICON,
  REPAIR_UNLOCK_WORDS,
} from '../constants/carpentry'
import { SHOP_TEXT } from '../constants/shop'
import { COIN_ICON } from '../constants/ui'
import type { BagAction, BagEntry, BagLine, BagPoint, BagView } from '../ui/BagPanel'
import { formatReis } from '../ui/formatReis'
import { carpentryRows, readyAtIfOrdered, readyWhen, timeLeft, type CarpentryRow } from './carpentryRows'

export type CostKind = 'reis' | 'wood' | 'stone' | 'bars'
export const COST_ICON: Record<CostKind, string> = {
  reis: COIN_ICON,
  wood: 'lenha',
  stone: 'pedra',
  bars: 'barra-cobre',
}
function costs(row: CarpentryRow, now: number): readonly BagLine[] {
  const { cost, short, state, job } = row
  const unlock = REPAIR_UNLOCK_WORDS[cost.unlocks]
  if (state === 'done' || state === 'soon') return [[unlock]]
  const when = readyWhen(now, job?.readyAt ?? readyAtIfOrdered(row, now))
  const day =
    when.days === 0
      ? CARPENTRY_TEXT.ready.today
      : when.days === 1
        ? CARPENTRY_TEXT.ready.tomorrow
        : CARPENTRY_TEXT.ready.inDays(when.days)
  const finish = day + ' ' + when.hour + 'h' + String(when.minute).padStart(2, '0')
  if (job) {
    const left = timeLeft(now, job.readyAt)
    return [[unlock], [left.hours + ' h ' + left.minutes + ' min'], [finish]]
  }
  const material = (kind: CostKind, qty: number) =>
    qty ? [{ icon: COST_ICON[kind] }, { text: formatReis(qty), warn: short[kind] }] : []
  return [
    [...material('wood', cost.wood), ...material('stone', cost.stone), ...material('bars', cost.copperBars ?? 0)],
    [{ text: formatReis(cost.reis), warn: short.reis }, { icon: COIN_ICON }, '· ' + cost.hours + ' h'],
    [finish],
  ]
}

function action(row: CarpentryRow, order: (repair: RepairId, centre: BagPoint) => void): BagAction {
  switch (row.state) {
    case 'soon':
      return { label: CARPENTRY_TEXT.soon, disabled: true }
    case 'level':
      return { label: SHOP_TEXT.level(row.cost.nivel), disabled: true, locked: true }
    case 'busy':
      return { label: CARPENTRY_TEXT.busy, disabled: true }
    case 'running':
      return { label: SHOP_TEXT.running, disabled: true }
    case 'done':
      return { label: SHOP_TEXT.done, disabled: true }
    case 'orderable':
      return {
        label: row.upgrade ? CARPENTRY_TEXT.upgrade : CARPENTRY_TEXT.repair,
        run: (_, centre) => order(row.repair, centre),
      }
  }
}

/** Keep the rules on the existing repair rows; the bag owns selection, hit targets and the receipt. */
export function repairView(
  doc: PlayerDoc,
  now: () => number,
  order: (repair: RepairId, centre: BagPoint) => void,
): BagView {
  const byIcon = new Map<string, CarpentryRow>()
  const rowOf = (entry: BagEntry) => byIcon.get(entry.itemId)!
  return {
    shop: true,
    heading: SHOP_TEXT.repairs,
    tabIcon: CARPENTRY_TAB_ICON,
    title: () => CARPENTRY_TEXT.tab,
    emptyTitle: CARPENTRY_TEXT.tab,
    entries: () =>
      carpentryRows(doc).map((row) => {
        const itemId = REPAIR_ICON[row.repair]
        byIcon.set(itemId, row)
        return {
          itemId,
          qty: 0,
          quality: 0,
          label: '',
          locked: row.state === 'level' || row.state === 'soon',
          dimmed: row.state === 'done',
        }
      }),
    nameOf: (entry) => {
      const row = rowOf(entry)
      if (row.repair === 'casinha' || row.state === 'soon' || row.state === 'done' || row.job)
        return REPAIR_NAME[row.repair]
      return CARPENTRY_TEXT.footerName(REPAIR_NAME[row.repair], REPAIR_UNLOCK_WORDS[row.cost.unlocks])
    },
    dealOf: (entry) => ({ kind: 'price', qty: 1, unit: rowOf(entry).cost.reis }),
    detailsOf: (entry) => costs(rowOf(entry), now()),
    actionOf: (entry) => action(rowOf(entry), order),
  }
}
