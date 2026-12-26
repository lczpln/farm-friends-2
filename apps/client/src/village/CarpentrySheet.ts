import { DURATION_ICON } from '../ui/duration'
import { levelLock } from '../ui/bag/shopModel'
import {
  hasWorkbench,
  SECOND_GARDEN_SIZE,
  bicaBounds,
  GARDEN_START,
  isBarnBuildId,
  BUILD_ID,
  BUILD_HOURS,
  PLACED_BUILDS,
  countOf,
  type PlacedBuildId,
} from '@ff2/shared'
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
import { repairRow, carpentryRows, readyAtIfOrdered, readyWhen, timeLeft, type CarpentryRow } from './carpentryRows'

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
    return [[unlock], [{ icon: DURATION_ICON }, left.hours + ' h ' + left.minutes + ' min'], [finish]]
  }
  const material = (kind: CostKind, qty: number) =>
    qty ? [{ icon: COST_ICON[kind] }, { text: formatReis(qty), warn: short[kind] }] : []
  return [
    [...material('wood', cost.wood), ...material('stone', cost.stone), ...material('bars', cost.copperBars ?? 0)],
    [
      { text: formatReis(cost.reis), warn: short.reis },
      { icon: COIN_ICON },
      '·',
      { icon: DURATION_ICON },
      cost.hours + ' h',
    ],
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
        label: row.upgrade
          ? CARPENTRY_TEXT.upgrade
          : row.repair === 'estacao'
            ? CARPENTRY_TEXT.construct
            : CARPENTRY_TEXT.repair,
        run: (_, centre) => order(row.repair, centre),
      }
  }
}

/** Keep the rules on the existing repair rows; the bag owns selection, hit targets and the receipt. */
export function repairView(
  doc: PlayerDoc,
  now: () => number,
  order: (repair: RepairId, centre: BagPoint) => void,
  plan?: (what: PlacedBuildId) => void,
): BagView {
  const jobs = new Map<string, PlacedBuildId>()
  const buildings = () => {
    const next =
      doc.coop.size === 0
        ? BUILD_ID.coop4
        : doc.coop.size === 4
          ? BUILD_ID.coop8
          : doc.coop.size === 8
            ? BUILD_ID.coop12
            : undefined
    const barn =
      doc.barn.size === 0
        ? BUILD_ID.barn4
        : doc.barn.size === 4
          ? BUILD_ID.barn8
          : doc.barn.size === 8
            ? BUILD_ID.barn12
            : undefined
    jobs.clear()
    if (next) jobs.set('desbloqueio-galinheiro', next)
    if (!doc.coop.silo.built) jobs.set('desbloqueio-silo', BUILD_ID.silo)
    if (barn) jobs.set('desbloqueio-celeiro', barn)
    if (!hasWorkbench(doc)) jobs.set('desbloqueio-bancada', BUILD_ID.workbench)
    if (!doc.layout.secondGarden || doc.layout.secondGarden.building) jobs.set('cerca', BUILD_ID.secondGarden)
    return Array.from(jobs, ([itemId, what]) => ({
      itemId,
      qty: 0,
      quality: 0,
      label: '',
      ...(what === BUILD_ID.workbench
        ? levelLock(doc.progress.level < PLACED_BUILDS[what].nivel, 'Pra construir máquinas')
        : { locked: doc.progress.level < PLACED_BUILDS[what].nivel }),
    }))
  }
  const byIcon = new Map<string, CarpentryRow>()
  const rowOf = (entry: BagEntry) => byIcon.get(entry.itemId)!
  return {
    shop: true,
    heading: SHOP_TEXT.repairs,
    tabIcon: CARPENTRY_TAB_ICON,
    title: () => CARPENTRY_TEXT.tab,
    emptyTitle: CARPENTRY_TEXT.tab,
    entries: () => [
      ...carpentryRows(doc).map((row) => {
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
      ...buildings(),
    ],
    nameOf: (entry) => {
      const what = jobs.get(entry.itemId)
      if (what === BUILD_ID.secondGarden) return 'Horta 2 · ' + SECOND_GARDEN_SIZE.cols + 'x' + SECOND_GARDEN_SIZE.rows
      if (what === BUILD_ID.workbench) return 'Bancada'
      if (isBarnBuildId(what)) return 'Celeiro · ' + what.split('-')[1] + ' baias'
      if (what) return what === BUILD_ID.silo ? 'Silo' : 'Galinheiro · ' + what.split('-')[1] + ' galinhas'
      const row = rowOf(entry)
      if (row.repair === 'casinha' || row.state === 'soon' || row.state === 'done' || row.job)
        return REPAIR_NAME[row.repair]
      return CARPENTRY_TEXT.footerName(REPAIR_NAME[row.repair], REPAIR_UNLOCK_WORDS[row.cost.unlocks])
    },
    dealOf: (entry) => {
      const what = jobs.get(entry.itemId)
      return { kind: 'price', qty: 1, unit: what ? PLACED_BUILDS[what].reis : rowOf(entry).cost.reis }
    },
    detailsOf: (entry) => {
      const what = jobs.get(entry.itemId)
      if (!what) return costs(rowOf(entry), now())
      const { materials, reis } = PLACED_BUILDS[what]
      const job = doc.builds.find((b) => b.what === what)
      if (job) {
        const left = timeLeft(now(), job.readyAt)
        return [[SHOP_TEXT.running], [{ icon: DURATION_ICON }, left.hours + ' h ' + left.minutes + ' min']]
      }
      return [
        Object.entries(materials).flatMap(([icon, n]) => [
          { icon },
          { text: formatReis(n), warn: countOf(doc.inventory, icon) < n },
        ]),
        reis === 0
          ? [{ icon: DURATION_ICON }, BUILD_HOURS[what] + ' h']
          : [
              { text: formatReis(reis), warn: doc.wallet.reis < reis },
              { icon: COIN_ICON },
              '·',
              { icon: DURATION_ICON },
              BUILD_HOURS[what] + ' h',
            ],
        [what === BUILD_ID.secondGarden ? 'COM BICA QUEBRADA' : 'CONFIRME NA FAZENDA'],
      ]
    },
    actionOf: (entry) => {
      const what = jobs.get(entry.itemId)
      if (!what) return action(rowOf(entry), order)
      const row = PLACED_BUILDS[what]
      if (doc.progress.level < row.nivel) return { label: SHOP_TEXT.level(row.nivel), locked: true, disabled: true }
      const job = doc.builds[0]
      if (job) return { label: job.what === what ? SHOP_TEXT.running : CARPENTRY_TEXT.busy, disabled: true }
      return { label: row.from ? CARPENTRY_TEXT.upgrade : 'Construir', run: () => plan?.(what) }
    },
  }
}

/** The same receipt as Tio's workshop, scoped to the spout that was tapped. */
export function bicaView(
  doc: PlayerDoc,
  garden: 'first' | 'second',
  now: () => number,
  order: (row: CarpentryRow, at: BagPoint) => void,
): BagView {
  const second = garden === 'second'
  const row = () => repairRow(doc, 'bica', garden)
  const title = () => REPAIR_NAME.bica
  const current = () => (second ? (doc.layout.secondGarden?.bica ?? 0) : (doc.repairs.bica ?? 0))
  return {
    shop: true,
    featured: true,
    heading: 'Nív. ' + current() + ' · ' + (current() ? 'Rega automática' : 'Quebrada'),
    title,
    emptyTitle: title(),
    tabIcon: REPAIR_ICON.bica,
    entries: () => [{ itemId: REPAIR_ICON.bica, qty: 0, quality: 0, label: '' }],
    nameOf: () => {
      const size = second ? SECOND_GARDEN_SIZE : (doc.garden ?? GARDEN_START)
      const { v0, v1 } = bicaBounds({ u: 0, v: 0 }, size, row().level)
      return (row().state === 'done' ? 'Rega ' : 'Após obra · ') + (v1 - v0) + ' de ' + size.rows + ' fileiras'
    },
    dealOf: () => ({ kind: 'price', qty: 1, unit: row().cost.reis }),
    detailsOf: () => {
      const offer = row()
      if (offer.state === 'done') return [['REGA TOTAL ÀS 5H']]
      const lines = costs(offer, now())
      return [lines[0]!, lines[1]!, ['NÍVEL ' + offer.cost.nivel + ' · REGA ÀS 5H']]
    },
    actionOf: () => {
      const offer = row()
      return action(offer, (_, at) => order(offer, at))
    },
  }
}
