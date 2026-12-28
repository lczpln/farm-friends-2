import { bicaView, repairView } from './CarpentrySheet'
import {
  BRAZIL_UTC_OFFSET_MS,
  HOUR_MS,
  REPAIR_ID,
  REPAIRS,
  addItem,
  createPlayerDoc,
  defaultStarterLook,
  orderRepair,
  readyWhen,
  type PlayerDoc,
} from '@ff2/shared'
import { CARPENTRY_TEXT, REPAIR_ICON } from '../constants/carpentry'
import { describe, expect, it } from 'vitest'
import { CARPENTRY_ROW, carpentryRows, jobShare, readyAtIfOrdered, timeLeft } from './carpentryRows'

const at = (hour: number, day = 10) => Date.UTC(2026, 11, day, hour) - BRAZIL_UTC_OFFSET_MS

function farm(level: number, reis = 1_000_000): PlayerDoc {
  const doc = createPlayerDoc({
    id: 'owner',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: at(10),
  })
  doc.progress.level = level
  doc.wallet.reis = reis
  for (const id of ['lenha', 'pedra']) for (let i = 0; i < 3; i++) addItem(doc.inventory, id, 99)
  return doc
}

const rowOf = (doc: PlayerDoc, repair: string) => carpentryRows(doc).find((row) => row.repair === repair)!

describe('the carpentry rows (#273)', () => {
  it('offers one bench from level 22 with materials and hours only (#244)', () => {
    const doc = farm(21, 0)
    let selected = ''
    const shop = repairView(
      doc,
      () => at(10),
      () => {},
      (what) => {
        selected = what
      },
    )
    const entry = () => shop.entries().find((e) => e.itemId === 'desbloqueio-bancada')
    expect(entry()?.mystery).toBeTruthy()
    expect(shop.actionOf?.(entry()!)).toMatchObject({ locked: true, disabled: true })
    doc.progress.level++
    expect(entry()?.mystery).toBeUndefined()
    expect(shop.detailsOf?.(entry()!, 1)).toEqual([
      [{ icon: 'lenha' }, { text: '60', warn: false }, { icon: 'pedra' }, { text: '40', warn: false }],
      [{ icon: 'relogio' }, '4 h'],
      ['CONFIRME NA FAZENDA'],
    ])
    shop.actionOf?.(entry()!)?.run?.(1, { x: 0, y: 0 })
    expect(selected).toBe('bancada')
    doc.layout.placed.push({
      id: doc.layout.nextPlacedId++,
      frame: 'bancada_idle',
      position: { x: 1, y: 1 },
      map: 'farm',
    })
    expect(entry()).toBeUndefined()
  })
  it('asks for the place of the first weather station on the farm, and orders its upgrades here', () => {
    const { nivel } = REPAIRS.estacao[1]!
    const doc = farm(nivel)
    const planned: string[] = []
    const ordered: string[] = []
    const shop = repairView(
      doc,
      () => at(10),
      (repair) => ordered.push(repair),
      (what) => planned.push(what),
    )
    const press = () => {
      const entry = shop.entries().find(({ itemId }) => itemId === REPAIR_ICON.estacao)!
      shop.actionOf?.(entry)?.run?.(1, { x: 0, y: 0 })
      return shop.detailsOf?.(entry, 1)?.at(-1)
    }
    expect(press()).toEqual([CARPENTRY_TEXT.confirmOnFarm])
    doc.repairs.estacao = 1
    expect(press()).not.toEqual([CARPENTRY_TEXT.confirmOnFarm])
    expect({ planned, ordered }).toEqual({ planned: ['estacao'], ordered: ['estacao'] })
  })
  it('offers the second garden at 42 even with a 4x4 first garden, and keeps spout work on the farm', () => {
    const doc = farm(41)
    const shop = repairView(
      doc,
      () => at(10),
      () => {},
    )
    const garden = () => shop.entries().find((entry) => entry.itemId === 'cerca')
    expect(shop.entries().some((entry) => entry.itemId === 'reparo-bica')).toBe(false)
    expect(shop.actionOf?.(garden()!)).toMatchObject({ locked: true })
    doc.progress.level++
    expect(shop.actionOf?.(garden()!)?.label).toBe('Construir')
    doc.repairs.bica = 2
    doc.layout.secondGarden = { u: 25, v: 16, bica: 0 }
    expect(garden()).toBeUndefined()
    const first = bicaView(
      doc,
      'first',
      () => at(10),
      () => {},
    )
    const second = bicaView(
      doc,
      'second',
      () => at(10),
      () => {},
    )
    expect(first.title()).toBe('Bica')
    expect(second.title()).toBe('Bica')
    const entry = second.entries()[0]!
    expect(first.actionOf?.(entry)?.disabled).toBe(true)
    expect(second.actionOf?.(entry)?.label).toBe('Consertar')
    expect(second.nameOf?.(entry)).toContain('2 de 4')
    doc.layout.secondGarden.bica = 1
    expect(second.actionOf?.(entry)?.label).toBe('Aumentar')
    expect(second.nameOf?.(entry)).toContain('4 de 4')
    doc.layout.secondGarden.bica = 2
    expect(second.actionOf?.(entry)?.disabled).toBe(true)
    doc.layout.secondGarden.size = { cols: 6, rows: 6 }
    expect(second.actionOf?.(entry)?.locked).toBe(true)
    doc.progress.level = 45
    expect(second.actionOf?.(entry)?.label).toBe('Aumentar')
    expect(second.nameOf?.(entry)).toContain('6 de 6')
    expect(first.actionOf?.(entry)?.disabled).toBe(true)
  })
  it('lists workshop repairs once, by their next level', () => {
    const rows = carpentryRows(farm(1))
    expect(rows.map((row) => row.repair)).toEqual([
      'estacao',
      'casinha',
      'monjolo',
      'forno',
      'ponte',
      'estufa',
      'viveiro',
      'engenho',
    ])
  })

  it('offers a repair the Nível reaches, greys the others under their Nível and the beta`s "Em breve" ones', () => {
    const doc = farm(REPAIRS.casinha[0]!.nivel)
    expect(rowOf(doc, 'casinha')).toMatchObject({ state: CARPENTRY_ROW.orderable, level: 1, upgrade: false })
    expect(rowOf(doc, 'ponte').state).toBe(CARPENTRY_ROW.level)
    expect(rowOf(farm(12), 'monjolo').state).toBe(CARPENTRY_ROW.level)
    expect(rowOf(farm(13), 'monjolo').state).toBe(CARPENTRY_ROW.orderable)
    expect(rowOf(farm(15), 'forno').state).toBe(CARPENTRY_ROW.level)
    expect(rowOf(farm(16), 'forno').state).toBe(CARPENTRY_ROW.orderable)
    expect(rowOf(farm(50), 'engenho').state).toBe(CARPENTRY_ROW.soon)
  })

  it('marks what the player lacks', () => {
    const doc = farm(50, 100)
    expect(rowOf(doc, 'casinha').short).toEqual({ reis: true, wood: false, stone: false, bars: false })
  })

  it('shows the running job on its row and greys the others: one job at a time', () => {
    const doc = farm(50)
    expect(orderRepair(doc, REPAIR_ID.casinha, at(10), true)).toBeNull()
    expect(rowOf(doc, 'casinha')).toMatchObject({ state: CARPENTRY_ROW.running, job: { startedAt: at(10) } })
    expect(rowOf(doc, 'ponte').state).toBe(CARPENTRY_ROW.busy)
  })

  it('shows an upgrade only after the level under it, as Aumentar; a repair at its top sinks to the end, done', () => {
    const doc = farm(50)
    doc.repairs.estufa = 1
    expect(rowOf(doc, 'estufa')).toMatchObject({ level: 2, upgrade: true, state: CARPENTRY_ROW.orderable })
    doc.repairs.casinha = 1
    const rows = carpentryRows(doc)
    expect(rows.at(-1)).toMatchObject({ repair: 'casinha', state: CARPENTRY_ROW.done, level: 1 })
    expect(rows.filter((row) => row.repair === 'estufa')).toHaveLength(1)
  })

  it('says when Tio would finish: a late order is ready the next day', () => {
    const doc = farm(50)
    const casinha = rowOf(doc, 'casinha')
    expect(readyWhen(at(10), readyAtIfOrdered(casinha, at(10)))).toEqual({ days: 0, hour: 12, minute: 0 })
    // 2 working hours from 18:30: 30 minutes today, the rest from 05:00.
    const late = at(18) + HOUR_MS / 2
    expect(readyWhen(late, readyAtIfOrdered(casinha, late))).toEqual({ days: 1, hour: 6, minute: 30 })
  })

  it('fills the job bar by working time only', () => {
    const job = { startedAt: at(18), readyAt: at(7, 11) }
    expect(jobShare(job, at(18))).toBe(0)
    expect(jobShare(job, at(23))).toBeCloseTo(1 / 3)
    expect(jobShare(job, at(7, 11))).toBe(1)
  })

  it('counts the time left in working hours, rounded up to the minute', () => {
    const job = { startedAt: at(18), readyAt: at(7, 11) }
    // 18:00 to 19:00 today and 05:00 to 07:00 tomorrow: 3 working hours.
    expect(timeLeft(job.startedAt, job.readyAt)).toEqual({ hours: 3, minutes: 0 })
    expect(timeLeft(at(23), job.readyAt)).toEqual({ hours: 2, minutes: 0 })
    expect(timeLeft(at(6, 11) + 1, job.readyAt)).toEqual({ hours: 1, minutes: 0 })
    expect(timeLeft(at(7, 11) - HOUR_MS / 3, job.readyAt)).toEqual({ hours: 0, minutes: 20 })
    expect(timeLeft(at(8, 11), job.readyAt)).toEqual({ hours: 0, minutes: 0 })
  })
})
