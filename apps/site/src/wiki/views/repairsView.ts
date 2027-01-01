/** "Obras e carpintaria": Tio Cedinho's repairs and buildings, plus the workbench's machines. */
import {
  BUILD_NAME,
  CHEESE_VALUE_FACTOR,
  ESTUFA_SIDES,
  GARDEN_START,
  HOUR_MS,
  JOB_HELP_MINUTES,
  MAYONNAISE_BASE_PRICE,
  EGG_BASE_PRICE,
  PROCESSORS,
  RACAO_PER_CAPIM,
  RACAO_PER_MILHO,
  type RepairId,
} from '@ff2/shared'
import { SECTION } from '../constants'
import { durationLabel, el } from '../dom'
import { duration, hours, listed, number, reis, times } from '../format'
import { BUILDINGS, GUIDE_SECTION, REPAIR_USE, REPAIR_USE_TEXT, START } from '../guideTexts'
import { ANCHOR, itemId, jobKey } from '../itemLinks'
import { buildRows, machineRows } from '../model/buildings'
import { repairName, repairRows } from '../model/repairs'
import { spoutHour } from '../model/routine'
import { villageFacts } from '../model/village'
import { CARPENTRY, SECTION_TEXT } from '../texts'
import { chip, jumps, materialList, named } from './materials'
import { bullets, heading3, paper, seeAlso, table, wikiSection } from './section'

/** The jobs that bring a place to cook. */
const COOKS: ReadonlySet<RepairId> = new Set(['casa', 'forno'])

export function repairsSection(): HTMLElement {
  const text = SECTION_TEXT.carpintaria
  const rows = repairRows().map((row) => [
    named(row.icon, row.name, row.key),
    number(row.nivel),
    reis(row.reis),
    materialList(row.materials),
    durationLabel(hours(row.hours * HOUR_MS)),
  ])
  const builds = buildRows().map((row) => [
    named(row.icon, BUILD_NAME[row.id], jobKey(row.id)),
    number(row.nivel),
    row.reis ? reis(row.reis) : BUILDINGS.free,
    materialList(row.materials),
    durationLabel(hours(row.workMs)),
  ])
  const machines = machineRows().map((row) => [
    named(row.icon, row.name),
    number(row.nivel),
    reis(row.reis),
    materialList(row.materials),
    durationLabel(duration(row.craftMs)),
  ])
  const greenhouse = ESTUFA_SIDES.map((side) => side * side)
  const extra: Partial<Record<RepairId, string>> = {
    estufa: REPAIR_USE_TEXT.greenhouse(greenhouse[0]!, listed(greenhouse.slice(1).map(String))),
    bica: REPAIR_USE_TEXT.spout(spoutHour),
  }
  const uses = [...new Set(repairRows().map((row) => row.id))].flatMap((id) => {
    const use = [REPAIR_USE[id], extra[id]].filter(Boolean).join(' ')
    const link = COOKS.has(id)
      ? seeAlso(REPAIR_USE_TEXT.recipes, SECTION.cooking, GUIDE_SECTION.cozinha.title)
      : id === 'viveiro'
        ? seeAlso(REPAIR_USE_TEXT.orchard, SECTION.orchard, GUIDE_SECTION.frutiferas.title)
        : null
    return use
      ? [
          el(
            'span',
            { id: id === 'bica' ? itemId(ANCHOR.spout) : undefined },
            el('b', {}, `${repairName(id)}. `),
            use,
            link,
          ),
        ]
      : []
  })
  const { bench, recipe, craft, place } = BUILDINGS.machinesHow
  return wikiSection(
    SECTION.repairs,
    text.title,
    text.icon,
    paper(
      jumps(
        chip('moeda', CARPENTRY.pricesTitle, ANCHOR.repairPrices),
        chip('desbloqueio-celeiro', BUILDINGS.title, ANCHOR.builds),
        chip('desbloqueio-bancada', BUILDINGS.machinesTitle, ANCHOR.machines),
      ),
      heading3(CARPENTRY.title, 'tora'),
      el('p', {}, text.intro(villageFacts.openHour, villageFacts.closeHour)),
      bullets([
        BUILDINGS.help(JOB_HELP_MINUTES),
        seeAlso(BUILDINGS.alerts, itemId(ANCHOR.notifications), START.alertsTitle),
      ]),
      heading3(REPAIR_USE_TEXT.title),
      bullets(uses),
      heading3(CARPENTRY.pricesTitle, undefined, ANCHOR.repairPrices),
      table(CARPENTRY.head, rows, { stack: true, about: repairRows().map((row) => row.key) }),
    ),
    paper(
      heading3(BUILDINGS.title, 'desbloqueio-celeiro', ANCHOR.builds),
      bullets([BUILDINGS.how, BUILDINGS.garden(GARDEN_START.cols, GARDEN_START.rows)]),
      table(BUILDINGS.head, builds, { stack: true, about: buildRows().map((row) => jobKey(row.id)) }),
    ),
    paper(
      heading3(BUILDINGS.machinesTitle, 'moedor', ANCHOR.machines),
      bullets([
        bench,
        recipe,
        craft,
        place,
        BUILDINGS.use.moedor(RACAO_PER_MILHO, RACAO_PER_CAPIM),
        BUILDINGS.use.maioneseira(
          duration(PROCESSORS.maioneseira.hours * HOUR_MS),
          times(MAYONNAISE_BASE_PRICE / EGG_BASE_PRICE),
        ),
        BUILDINGS.use.prensa(duration(PROCESSORS.prensa.hours * HOUR_MS), times(CHEESE_VALUE_FACTOR)),
      ]),
      table(BUILDINGS.machinesHead, machines, { stack: true, about: machineRows().map((row) => row.icon) }),
    ),
  )
}
